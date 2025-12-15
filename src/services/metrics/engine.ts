/**
 * Progress Metrics Engine - Main Controller
 * High-level API for tracking and scheduling
 */

import * as Crypto from 'expo-crypto';
import {
  TrackingRecord,
  ScheduleState,
  TargetMeta,
  UserPosition,
  QueueItem,
  M,
  K,
  AttemptQuality,
  qualityFromAttempts,
  WEIGHT_BY_QUALITY,
  StrengthEvent,
  TargetType,
  EventSource,
  TARGET_TYPE_MAP,
  SOURCE_TO_MODE,
} from './types';
import { getEventWeight, isPassiveExposure, MAX_PASSIVE_PER_WORD_PER_DAY } from './weights';
import {
  computeMetric,
  computePriority,
  initSchedule,
  updateSchedule,
  updateScheduleWithQuality,
  buildQueue,
  deriveSessionId,
} from './compute';
import * as Storage from './storage';
import { assertQueueValid, assertMetricValid, assertScheduleValid } from './assertions';

// ═══════════════════════════════════════════════════════════════════════════
// ENGINE STATE
// ═══════════════════════════════════════════════════════════════════════════

let initialized = false;
let enabled = true;
let debugMode = false;
let currentUid: string | null = null;

// In-memory caches (refreshed from DB)
let metricsCache: Map<string, number> = new Map();
let metasCache: Map<string, TargetMeta> = new Map();
let positionCache: UserPosition | null = null;

// Passive exposure tracking (reset daily)
let passiveCountToday: Map<string, number> = new Map();
let passiveCountDate: string = '';

function getPassiveCount(targetId: string): number {
  const today = new Date().toISOString().split('T')[0];
  if (passiveCountDate !== today) {
    // New day, reset counts
    passiveCountToday.clear();
    passiveCountDate = today;
  }
  return passiveCountToday.get(targetId) ?? 0;
}

function incrementPassiveCount(targetId: string): void {
  const current = getPassiveCount(targetId);
  passiveCountToday.set(targetId, current + 1);
}

// ═══════════════════════════════════════════════════════════════════════════
// DEBUG LOGGING
// ═══════════════════════════════════════════════════════════════════════════

function log(action: string, data?: any): void {
  if (!debugMode) return;
  console.log(`[SmartLayer] ${action}`, data ?? '');
}

function logError(action: string, error: any): void {
  console.error(`[SmartLayer] ${action} ERROR:`, error);
}

// ═══════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════

export interface InitOptions {
  enabled?: boolean;
  debug?: boolean;
}

export async function initialize(uid: string, options: InitOptions = {}): Promise<void> {
  enabled = options.enabled ?? true;
  debugMode = options.debug ?? false;
  
  log('initialize', { uid, enabled, debug: debugMode });
  
  if (!enabled) {
    log('initialize', 'DISABLED - noop mode');
    initialized = true;
    currentUid = uid;
    return;
  }
  
  await Storage.initStorage();
  currentUid = uid;
  
  // Load metas
  metasCache = await Storage.getAllMetas();
  log('initialize', { metasLoaded: metasCache.size });
  
  // Load position (or create default)
  positionCache = await Storage.getPosition(uid);
  if (!positionCache) {
    positionCache = { uid, cl: 1, cp: 0, ut: Date.now() };
    await Storage.savePosition(positionCache);
  }
  log('initialize', { position: positionCache });
  
  // Pre-compute metrics for all targets with records
  const allRecords = await Storage.getAllRecordsForUser(uid);
  const now = Date.now();
  
  for (const [tid, records] of allRecords) {
    metricsCache.set(tid, computeMetric(records, now));
  }
  log('initialize', { metricsComputed: metricsCache.size });
  
  initialized = true;
  log('initialize', 'COMPLETE');
}

/**
 * Reset engine state (call on logout)
 */
export async function reset(): Promise<void> {
  log('reset', 'clearing state');
  
  initialized = false;
  currentUid = null;
  metricsCache.clear();
  metasCache.clear();
  positionCache = null;
  
  log('reset', 'COMPLETE');
}

/**
 * Check if engine is enabled and ready
 */
export function isEnabled(): boolean {
  return enabled && initialized;
}

function ensureInit(): boolean {
  if (!enabled) {
    return false; // Silent noop when disabled
  }
  if (!initialized || !currentUid) {
    logError('ensureInit', 'Engine not initialized');
    return false;
  }
  return true;
}

// ═══════════════════════════════════════════════════════════════════════════
// RECORD TRACKING
// ═══════════════════════════════════════════════════════════════════════════

export type PracticeMode = 'flashcard' | 'quiz' | 'typing' | 'lesson' | 'tutor' | 'story';

const modeMap: Record<PracticeMode, number> = {
  flashcard: M.FC,
  quiz: M.MC,
  typing: M.TP,
  lesson: M.LS,
  tutor: M.TT,
  story: M.ST,
};

export interface RecordInput {
  targetId: string;
  targetType: 'word' | 'grammar';
  mode: PracticeMode;
  correct: boolean;
  durationMs: number;
  weight?: number;
  /** For MCQ: number of attempts needed (1-4, where 4 = failed) */
  attempts?: number;
}

/**
 * Record a practice interaction
 */
export async function recordPractice(input: RecordInput): Promise<void> {
  if (!ensureInit()) return;
  
  log('record', { targetId: input.targetId, mode: input.mode, correct: input.correct, attempts: input.attempts });
  const now = Date.now();
  
  // Determine quality and weight for MCQ graduated scoring
  let quality: AttemptQuality | null = null;
  let weight = input.weight ?? 1.0;
  let correct = input.correct;
  
  if (input.attempts !== undefined) {
    // MCQ mode: use attempts to determine quality and weight
    quality = qualityFromAttempts(input.attempts);
    weight = WEIGHT_BY_QUALITY[quality];
    correct = quality !== 'fail';
  }
  
  const record: TrackingRecord = {
    id: Crypto.randomUUID(),
    uid: currentUid!,
    tid: input.targetId,
    tt: input.targetType === 'word' ? 0 : 1,
    m: modeMap[input.mode],
    r: correct,
    d: input.durationMs,
    ts: now,
    w: weight,
    s: false,
  };
  
  // Save record
  await Storage.insertRecord(record);
  
  // Update schedule
  let schedule = await Storage.getSchedule(currentUid!, input.targetId);
  if (!schedule) {
    schedule = initSchedule(input.targetId, record.tt, currentUid!, now);
  }
  
  // Use graduated SRS if quality is available, otherwise binary
  if (quality !== null) {
    schedule = updateScheduleWithQuality(schedule, quality, input.durationMs, now);
  } else {
    schedule = updateSchedule(schedule, input.correct, input.durationMs, now);
  }
  await Storage.saveSchedule(schedule);
  
  // Recompute metric for this target
  const records = await Storage.getRecordsForTarget(currentUid!, input.targetId);
  const metric = computeMetric(records, now);
  metricsCache.set(input.targetId, metric);
  
  // Dev-only validation
  assertMetricValid(input.targetId, metric);
  assertScheduleValid(input.targetId, schedule.iv, schedule.ef, schedule.cs);
}

// ═══════════════════════════════════════════════════════════════════════════
// UNIFIED STRENGTH EVENT API (New)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Record a learning event using the unified StrengthEvent model.
 * This is the preferred API for new code.
 */
export async function recordStrengthEvent(event: StrengthEvent): Promise<void> {
  if (!ensureInit()) return;
  
  log('recordStrengthEvent', { 
    targetId: event.targetId, 
    targetType: event.targetType,
    source: event.source, 
    correct: event.correct,
  });
  
  const now = Date.now();
  
  // Handle passive exposure limits
  if (isPassiveExposure(event.source)) {
    const count = getPassiveCount(event.targetId);
    if (count >= MAX_PASSIVE_PER_WORD_PER_DAY) {
      log('recordStrengthEvent', `Passive limit reached for ${event.targetId}`);
      return; // Skip this event
    }
    incrementPassiveCount(event.targetId);
  }
  
  // Get weight from config (with optional override)
  let weight = getEventWeight(event.source, event.weight);
  let correct = event.correct ?? true; // Passive = true
  
  // Handle MCQ graduated scoring
  let quality: AttemptQuality | null = null;
  if (event.attempts !== undefined) {
    quality = qualityFromAttempts(event.attempts);
    weight = weight * WEIGHT_BY_QUALITY[quality];
    correct = quality !== 'fail';
  }
  
  // Convert to internal TrackingRecord
  const record: TrackingRecord = {
    id: Crypto.randomUUID(),
    uid: currentUid!,
    tid: event.targetId,
    tt: TARGET_TYPE_MAP[event.targetType] as 0 | 1,
    m: SOURCE_TO_MODE[event.source],
    r: correct,
    d: event.durationMs ?? 0,
    ts: now,
    w: weight,
    s: false,
  };
  
  // Save record
  await Storage.insertRecord(record);
  
  // Update schedule (skip for passive exposure - no SRS for listening)
  if (!isPassiveExposure(event.source)) {
    let schedule = await Storage.getSchedule(currentUid!, event.targetId);
    if (!schedule) {
      schedule = initSchedule(event.targetId, record.tt, currentUid!, now);
    }
    
    if (quality !== null) {
      schedule = updateScheduleWithQuality(schedule, quality, event.durationMs ?? 0, now);
    } else {
      schedule = updateSchedule(schedule, correct, event.durationMs ?? 0, now);
    }
    await Storage.saveSchedule(schedule);
  }
  
  // Recompute metric for this target
  const records = await Storage.getRecordsForTarget(currentUid!, event.targetId);
  const metric = computeMetric(records, now);
  metricsCache.set(event.targetId, metric);
  
  log('recordStrengthEvent', { targetId: event.targetId, newMetric: metric });
}

/**
 * Record multiple events (e.g., all words in a sentence for exposure)
 */
export async function recordStrengthEvents(events: StrengthEvent[]): Promise<void> {
  for (const event of events) {
    await recordStrengthEvent(event);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// WEAK WORDS API (for AI Tutor)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get the weakest vocabulary words for targeted practice.
 * Returns word IDs sorted by lowest strength (weakest first).
 * 
 * @param limit Max words to return
 * @param minStrength Only include words below this strength (default 50)
 */
export function getWeakestWords(limit: number = 10, minStrength: number = 50): string[] {
  const weakWords: Array<{ id: string; strength: number }> = [];
  
  for (const [targetId, strength] of metricsCache.entries()) {
    // Only include word targets (not grammar or comprehension)
    const meta = metasCache.get(targetId);
    if (meta && meta.tt !== 0) continue; // Skip non-word targets
    
    if (strength < minStrength) {
      weakWords.push({ id: targetId, strength });
    }
  }
  
  // Sort by strength ascending (weakest first)
  weakWords.sort((a, b) => a.strength - b.strength);
  
  // Return just the IDs
  return weakWords.slice(0, limit).map(w => w.id);
}

/**
 * Get vocabulary distribution by strength buckets.
 * Used for AI Tutor recommendations.
 */
export function getVocabDistribution(): {
  critical: string[];  // < 20
  weak: string[];      // 20-49
  stable: string[];    // 50-79
  strong: string[];    // 80+
} {
  const result = {
    critical: [] as string[],
    weak: [] as string[],
    stable: [] as string[],
    strong: [] as string[],
  };
  
  for (const [targetId, strength] of metricsCache.entries()) {
    const meta = metasCache.get(targetId);
    if (meta && meta.tt !== 0) continue; // Skip non-word targets
    
    if (strength < 20) result.critical.push(targetId);
    else if (strength < 50) result.weak.push(targetId);
    else if (strength < 80) result.stable.push(targetId);
    else result.strong.push(targetId);
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════
// QUERY APIS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get metric (0-100) for a target
 */
export function getMetric(targetId: string): number {
  return metricsCache.get(targetId) ?? 0;
}

/**
 * Get metrics for multiple targets
 */
export function getMetrics(targetIds: string[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const id of targetIds) {
    result.set(id, metricsCache.get(id) ?? 0);
  }
  return result;
}

/**
 * Get study queue (ordered by priority)
 */
export async function getQueue(maxItems: number = 20): Promise<QueueItem[]> {
  if (!ensureInit()) return [];
  
  const now = Date.now();
  
  const schedules = await Storage.getAllSchedules(currentUid!);
  
  const queue = buildQueue(
    schedules,
    metricsCache,
    metasCache,
    positionCache!,
    now,
    maxItems
  );
  
  // Dev-only validation
  assertQueueValid(queue, metasCache, positionCache!, maxItems);
  
  log('getQueue', { requested: maxItems, received: queue.length });
  
  return queue;
}

/**
 * Get count of due items
 */
export async function getDueCount(): Promise<number> {
  if (!ensureInit()) return 0;
  
  const now = Date.now();
  const schedules = await Storage.getAllSchedules(currentUid!);
  const count = schedules.filter(s => now >= s.nd).length;
  
  log('getDueCount', { count });
  return count;
}

// ═══════════════════════════════════════════════════════════════════════════
// CURRICULUM POSITION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Update user's curriculum position
 */
export async function updatePosition(level: number, lessonIndex: number): Promise<void> {
  if (!ensureInit()) return;
  
  log('updatePosition', { level, lessonIndex });
  const now = Date.now();
  
  positionCache = {
    uid: currentUid!,
    cl: level,
    cp: lessonIndex,
    ut: now,
  };
  
  await Storage.savePosition(positionCache);
}

/**
 * Get current position
 */
export function getPosition(): { level: number; lessonIndex: number } | null {
  if (!positionCache) return null;
  return { level: positionCache.cl, lessonIndex: positionCache.cp };
}

// ═══════════════════════════════════════════════════════════════════════════
// METADATA SYNC
// ═══════════════════════════════════════════════════════════════════════════

export interface MetaInput {
  targetId: string;
  targetType: 'word' | 'grammar';
  hskLevel: number;
  lessonIndex: number;
  isCritical?: boolean;
}

/**
 * Sync target metadata from backend
 */
export async function syncMetas(metas: MetaInput[]): Promise<void> {
  const now = Date.now();
  
  const converted: TargetMeta[] = metas.map(m => ({
    tid: m.targetId,
    tt: m.targetType === 'word' ? 0 : 1,
    lv: m.hskLevel,
    pi: m.lessonIndex,
    cr: m.isCritical ?? false,
  }));
  
  await Storage.bulkSaveMeta(converted, now);
  
  // Refresh cache
  metasCache = await Storage.getAllMetas();
}

// ═══════════════════════════════════════════════════════════════════════════
// SYNC OPERATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get records pending sync
 */
export async function getPendingRecords(): Promise<TrackingRecord[]> {
  if (!ensureInit()) return [];
  return Storage.getUnsyncedRecords(currentUid!);
}

/**
 * Mark records as synced
 */
export async function markSynced(recordIds: string[]): Promise<void> {
  await Storage.markRecordsSynced(recordIds);
}

/**
 * Get count of pending sync records
 */
export async function getPendingCount(): Promise<number> {
  if (!ensureInit()) return 0;
  return Storage.getUnsyncedCount(currentUid!);
}

/**
 * Import records from cloud (for new device)
 */
export async function importRecords(records: TrackingRecord[]): Promise<void> {
  await Storage.bulkInsertRecords(records);
}

/**
 * Rebuild all schedules from records (after import)
 */
export async function rebuildSchedules(): Promise<void> {
  if (!ensureInit()) return;
  
  log('rebuildSchedules', 'starting');
  const now = Date.now();
  
  const targets = await Storage.getDistinctTargets(currentUid!);
  
  for (const { tid, tt } of targets) {
    const records = await Storage.getRecordsForTarget(currentUid!, tid);
    if (!records.length) continue;
    
    // Sort chronologically
    const sorted = [...records].sort((a, b) => a.ts - b.ts);
    
    // Replay to rebuild schedule
    let schedule = initSchedule(tid, tt, currentUid!, sorted[0].ts);
    for (const rec of sorted) {
      schedule = updateSchedule(schedule, rec.r, rec.d, rec.ts);
    }
    
    await Storage.saveSchedule(schedule);
    
    // Update metric cache
    metricsCache.set(tid, computeMetric(records, now));
  }
  
  log('rebuildSchedules', { targetsRebuilt: targets.length });
}

// ═══════════════════════════════════════════════════════════════════════════
// MAINTENANCE
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Prune old records (call after sync)
 */
export async function prune(): Promise<number> {
  if (!ensureInit()) return 0;
  
  const pruned = await Storage.pruneRecords(currentUid!, Date.now());
  log('prune', { recordsPruned: pruned });
  return pruned;
}

/**
 * Force refresh metrics from storage
 */
export async function refreshMetrics(): Promise<void> {
  if (!ensureInit()) return;
  
  const now = Date.now();
  const allRecords = await Storage.getAllRecordsForUser(currentUid!);
  
  metricsCache.clear();
  for (const [tid, records] of allRecords) {
    metricsCache.set(tid, computeMetric(records, now));
  }
  
  log('refreshMetrics', { count: metricsCache.size });
}

// ═══════════════════════════════════════════════════════════════════════════
// ANALYTICS (for profile display)
// ═══════════════════════════════════════════════════════════════════════════

export interface BucketCounts {
  fresh: number;      // metric >= 80
  stable: number;     // metric 50-79
  weak: number;       // metric 20-49
  critical: number;   // metric < 20
}

/**
 * Get vocabulary bucket distribution
 */
export function getBuckets(): BucketCounts {
  const counts: BucketCounts = { fresh: 0, stable: 0, weak: 0, critical: 0 };
  
  for (const m of metricsCache.values()) {
    if (m >= 80) counts.fresh++;
    else if (m >= 50) counts.stable++;
    else if (m >= 20) counts.weak++;
    else counts.critical++;
  }
  
  return counts;
}

/**
 * Get average metric across all targets
 */
export function getAverageMetric(): number {
  if (metricsCache.size === 0) return 0;
  
  let sum = 0;
  for (const m of metricsCache.values()) {
    sum += m;
  }
  return sum / metricsCache.size;
}

