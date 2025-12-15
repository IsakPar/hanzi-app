/**
 * Progress Metrics Engine - Core Computations
 * Internal scoring and scheduling algorithms
 */

import { 
  TrackingRecord, 
  ScheduleState, 
  TargetMeta, 
  UserPosition,
  QueueItem,
  K,
  AttemptQuality,
  qualityFromAttempts,
  SRS_MULTIPLIER,
  EASE_DELTA,
} from './types';

// ═══════════════════════════════════════════════════════════════════════════
// METRIC COMPUTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute behavioral metric for a target (0-100)
 * Higher = stronger retention
 */
export function computeMetric(
  records: TrackingRecord[],
  t: number
): number {
  if (!records.length) return 0;
  
  // Sort by recency, cap at limit
  const sorted = [...records].sort((a, b) => b.ts - a.ts).slice(0, K.ME);
  
  let ws = 0, tw = 0;
  
  for (const rec of sorted) {
    const age = t - rec.ts;
    const tw1 = Math.exp(-K.L * age);
    const tw2 = rec.w || 1;
    const cw = tw1 * tw2;
    
    ws += (rec.r ? 1 : 0) * cw;
    tw += cw;
  }
  
  return tw > 0 ? (ws / tw) * 100 : 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// SCHEDULE STATE MANAGEMENT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Create initial schedule state for new target
 */
export function initSchedule(
  tid: string,
  tt: 0 | 1,
  uid: string,
  t: number
): ScheduleState {
  return {
    tid,
    tt,
    uid,
    iv: K.IL,
    ef: K.ED,
    nd: t,
    cs: 0,
    ut: t,
  };
}

/**
 * Update schedule state after practice (binary correct/incorrect)
 * @deprecated Use updateScheduleWithQuality for MCQ
 */
export function updateSchedule(
  state: ScheduleState,
  result: boolean,
  duration: number,
  t: number
): ScheduleState {
  // Convert binary to quality for backwards compatibility
  const quality: AttemptQuality = result ? 'easy' : 'fail';
  return updateScheduleWithQuality(state, quality, duration, t);
}

/**
 * Update schedule state with graduated quality (MCQ support)
 */
export function updateScheduleWithQuality(
  state: ScheduleState,
  quality: AttemptQuality,
  duration: number,
  t: number
): ScheduleState {
  if (quality === 'fail') {
    // Reset interval, reduce ease significantly
    return {
      ...state,
      iv: K.IL,
      ef: Math.max(state.ef + EASE_DELTA.fail, K.EL),
      nd: t + K.D,
      cs: 0,
      ut: t,
    };
  }
  
  // Success (easy/good/hard)
  const speedBonus = duration < K.ST ? K.SB : 1;
  const qualityMult = SRS_MULTIPLIER[quality];
  const easeDelta = EASE_DELTA[quality];
  
  // Calculate new interval
  const baseInterval = state.iv === 0 ? 1 : state.iv;
  const newInterval = Math.max(
    K.IL,
    Math.min(
      Math.round(baseInterval * state.ef * qualityMult * speedBonus),
      K.IU
    )
  );
  
  // Update ease factor
  const newEase = Math.max(
    K.EL,
    Math.min(state.ef + easeDelta, K.EU)
  );
  
  return {
    ...state,
    iv: newInterval,
    ef: newEase,
    nd: t + (newInterval * K.D),
    cs: state.cs + 1, // Streak continues (fail case handled above)
    ut: t,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// PRIORITY COMPUTATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute priority score for queue ordering
 * Returns null if target should be excluded (gated)
 */
export function computePriority(
  metric: number,
  meta: TargetMeta,
  pos: UserPosition
): number | null {
  // Gate: future curriculum position
  if (meta.pi > pos.cp) return null;
  
  // Gate: beyond I+1 level
  const ld = meta.lv - pos.cl;
  if (ld > 1) return null;
  
  // Base: inverse of metric
  const base = 100 - metric;
  
  // Level weight (lookup with offset)
  const lIdx = Math.max(0, Math.min(ld + 2, K.LW.length - 1));
  const lw = K.LW[lIdx];
  
  // Freshness weight
  const pa = pos.cp - meta.pi;
  let fw: number;
  if (pa < 0) {
    fw = K.FW[0];
  } else if (pa <= 3) {
    fw = K.FW[1];
  } else if (pa <= 10) {
    fw = K.FW[2];
  } else {
    fw = K.FW[3];
  }
  
  let score = base * lw * fw;
  
  // Critical floor
  if (meta.cr) {
    score = Math.max(score, K.CF);
  }
  
  return score;
}

// ═══════════════════════════════════════════════════════════════════════════
// QUEUE SELECTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Build study queue from eligible items
 */
export function buildQueue(
  schedules: ScheduleState[],
  metrics: Map<string, number>,
  metas: Map<string, TargetMeta>,
  pos: UserPosition,
  t: number,
  max: number = 20
): QueueItem[] {
  const queue: QueueItem[] = [];
  const seen = new Set<string>();
  
  // Primary: due items
  for (const sch of schedules) {
    if (t < sch.nd) continue;
    
    const m = metrics.get(sch.tid) ?? 100;
    const meta = metas.get(sch.tid);
    if (!meta) continue;
    
    const sc = computePriority(m, meta, pos);
    if (sc === null) continue;
    
    queue.push({ tid: sch.tid, sc });
    seen.add(sch.tid);
  }
  
  // Sort primary by score desc
  queue.sort((a, b) => b.sc - a.sc);
  
  // Rescue: almost due + weak
  const rescue: QueueItem[] = [];
  
  for (const sch of schedules) {
    if (rescue.length >= K.RM) break;
    
    const daysUntil = (sch.nd - t) / K.D;
    if (daysUntil <= 0 || daysUntil > K.RD) continue;
    
    const m = metrics.get(sch.tid) ?? 100;
    if (m >= K.RT) continue;
    
    if (seen.has(sch.tid)) continue;
    
    const meta = metas.get(sch.tid);
    if (!meta) continue;
    
    const sc = computePriority(m, meta, pos);
    if (sc === null) continue;
    
    rescue.push({ tid: sch.tid, sc });
  }
  
  rescue.sort((a, b) => b.sc - a.sc);
  
  // Combine and limit
  return [...queue, ...rescue].slice(0, max);
}

// ═══════════════════════════════════════════════════════════════════════════
// SESSION DERIVATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Derive session ID from timestamp (deterministic)
 */
export function deriveSessionId(uid: string, ts: number): string {
  const rnd = Math.floor(ts / 60000) * 60000;
  return `${uid}-${rnd}`;
}

/**
 * Get time period from timestamp (0=morning, 1=afternoon, 2=evening, 3=night)
 */
export function getTimePeriod(ts: number): number {
  const h = new Date(ts).getHours();
  if (h >= 5 && h < 12) return 0;
  if (h >= 12 && h < 17) return 1;
  if (h >= 17 && h < 21) return 2;
  return 3;
}

