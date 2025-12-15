/**
 * Handwriting Analytics Service
 * 
 * Optional Smart Layer integration for tracking handwriting practice.
 * Non-blocking, fire-and-forget - never gates or blocks the user.
 */

import type { 
  WritingResult, 
  HandwritingEventMetadata,
  PracticeMode 
} from '../../types/handwriting';
import { isScorePassingForSmartLayer } from './scoring-engine';

// ============================================
// Event Types (extends Smart Layer schema)
// ============================================

interface HandwritingEvent {
  id: string;
  userId: string;
  atomId: string;
  atomType: 'word';
  mode: 'handwriting';
  correct: boolean;
  responseMs: number;
  timestamp: number;
  weight: number;
  sessionId: string;
  metadata: HandwritingEventMetadata;
}

// ============================================
// Session Management
// ============================================

let currentSessionId: string | null = null;
let sessionStartTime: number = 0;

/**
 * Generate a unique ID
 */
function generateId(): string {
  return `hw_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Get or create a session ID
 * New session if more than 30 minutes since last activity
 */
function getSessionId(): string {
  const now = Date.now();
  const SESSION_GAP_MS = 30 * 60 * 1000; // 30 minutes
  
  if (!currentSessionId || (now - sessionStartTime) > SESSION_GAP_MS) {
    currentSessionId = generateId();
    sessionStartTime = now;
  }
  
  return currentSessionId;
}

// ============================================
// Event Storage (Local Queue)
// ============================================

// Local queue for events before sync
const eventQueue: HandwritingEvent[] = [];
const MAX_QUEUE_SIZE = 100;

/**
 * Add event to local queue
 */
function queueEvent(event: HandwritingEvent): void {
  eventQueue.push(event);
  
  // Keep queue bounded
  if (eventQueue.length > MAX_QUEUE_SIZE) {
    eventQueue.shift();
  }
}

/**
 * Get all queued events (for sync)
 */
export function getQueuedEvents(): HandwritingEvent[] {
  return [...eventQueue];
}

/**
 * Clear events after successful sync
 */
export function clearQueuedEvents(): void {
  eventQueue.length = 0;
}

// ============================================
// Character Statistics (Local Cache)
// ============================================

interface CharacterStats {
  character: string;
  practiceCount: number;
  averageScore: number;
  bestScore: number;
  lastPracticed: number;
  scores: number[]; // Last 10 scores
}

const characterStats = new Map<string, CharacterStats>();

/**
 * Update local stats for a character
 */
function updateCharacterStats(character: string, score: number): void {
  const existing = characterStats.get(character);
  
  if (existing) {
    const newScores = [...existing.scores, score].slice(-10);
    const avgScore = newScores.reduce((a, b) => a + b, 0) / newScores.length;
    
    characterStats.set(character, {
      character,
      practiceCount: existing.practiceCount + 1,
      averageScore: Math.round(avgScore),
      bestScore: Math.max(existing.bestScore, score),
      lastPracticed: Date.now(),
      scores: newScores,
    });
  } else {
    characterStats.set(character, {
      character,
      practiceCount: 1,
      averageScore: score,
      bestScore: score,
      lastPracticed: Date.now(),
      scores: [score],
    });
  }
}

/**
 * Get stats for a character
 */
export function getCharacterStats(character: string): CharacterStats | null {
  return characterStats.get(character) || null;
}

/**
 * Get all character stats
 */
export function getAllCharacterStats(): CharacterStats[] {
  return Array.from(characterStats.values());
}

/**
 * Get characters that need more practice (score < 70)
 */
export function getWeakCharacters(): CharacterStats[] {
  return Array.from(characterStats.values())
    .filter(s => s.averageScore < 70)
    .sort((a, b) => a.averageScore - b.averageScore);
}

// ============================================
// Event Logging
// ============================================

/**
 * Log a handwriting practice event
 * Non-blocking - errors are silently caught
 */
export function logHandwritingPractice(
  result: WritingResult,
  userId: string = 'local_user'
): void {
  try {
    const event: HandwritingEvent = {
      id: generateId(),
      userId,
      atomId: result.character,
      atomType: 'word',
      mode: 'handwriting',
      correct: isScorePassingForSmartLayer(result.score),
      responseMs: result.timeMs,
      timestamp: Date.now(),
      weight: 1.0,
      sessionId: getSessionId(),
      metadata: {
        score: result.score,
        strokeAccuracy: result.accuracyScore,
        orderAccuracy: result.orderScore,
        directionAccuracy: result.directionScore,
        practiceMode: result.practiceMode,
        strokeCount: result.totalStrokes,
        perfectStrokes: result.perfectStrokes,
      },
    };
    
    // Queue for later sync
    queueEvent(event);
    
    // Update local stats
    updateCharacterStats(result.character, result.score);
    
  } catch (error) {
    // Silent fail - analytics should never block the user
    console.warn('[Handwriting Analytics] Failed to log event:', error);
  }
}

// ============================================
// Aggregated Insights
// ============================================

export interface HandwritingInsights {
  totalPracticed: number;
  uniqueCharacters: number;
  averageScore: number;
  bestCharacter: string | null;
  worstCharacter: string | null;
  recentImprovement: number; // % change in last 10 vs previous 10
}

/**
 * Get aggregated insights from practice history
 */
export function getInsights(): HandwritingInsights {
  const stats = getAllCharacterStats();
  
  if (stats.length === 0) {
    return {
      totalPracticed: 0,
      uniqueCharacters: 0,
      averageScore: 0,
      bestCharacter: null,
      worstCharacter: null,
      recentImprovement: 0,
    };
  }
  
  const totalPracticed = stats.reduce((sum, s) => sum + s.practiceCount, 0);
  const avgScore = stats.reduce((sum, s) => sum + s.averageScore, 0) / stats.length;
  
  const sorted = [...stats].sort((a, b) => b.averageScore - a.averageScore);
  
  return {
    totalPracticed,
    uniqueCharacters: stats.length,
    averageScore: Math.round(avgScore),
    bestCharacter: sorted[0]?.character || null,
    worstCharacter: sorted[sorted.length - 1]?.character || null,
    recentImprovement: 0, // TODO: Calculate from event history
  };
}

// ============================================
// Export Service Index
// ============================================

export const HandwritingAnalytics = {
  logPractice: logHandwritingPractice,
  getCharacterStats,
  getAllStats: getAllCharacterStats,
  getWeakCharacters,
  getInsights,
  getQueuedEvents,
  clearQueuedEvents,
};

export default HandwritingAnalytics;

