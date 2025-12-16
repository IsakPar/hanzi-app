/**
 * Progress Metrics Engine - Types
 * Internal tracking system for learning progress
 */

// ═══════════════════════════════════════════════════════════════════════════
// CORE DATA STRUCTURES
// ═══════════════════════════════════════════════════════════════════════════

/** Learning interaction record */
export interface TrackingRecord {
  id: string;
  uid: string;
  tid: string;              // target identifier
  tt: 0 | 1;                // target type: 0=word, 1=grammar
  m: number;                // mode flags
  r: boolean;               // result
  d: number;                // duration ms
  ts: number;               // timestamp
  w: number;                // weight multiplier
  s: boolean;               // sync status
}

/** Scheduling state per target */
export interface ScheduleState {
  tid: string;
  tt: 0 | 1;
  uid: string;
  iv: number;               // interval
  ef: number;               // factor
  nd: number;               // next date
  cs: number;               // consecutive
  ut: number;               // updated
}

/** Target metadata from curriculum */
export interface TargetMeta {
  tid: string;
  tt: 0 | 1;
  lv: number;               // level 1-9
  pi: number;               // position index in curriculum
  cr: boolean;              // critical flag
}

/** User curriculum position */
export interface UserPosition {
  uid: string;
  cl: number;               // current level
  cp: number;               // current position
  ut: number;               // updated
}

// ═══════════════════════════════════════════════════════════════════════════
// TARGET TYPES
// ═══════════════════════════════════════════════════════════════════════════

/** What kind of learning target is being tracked */
export type TargetType = 
  | 'word'                    // Vocabulary item
  | 'grammar'                 // Grammar pattern
  | 'passage_comprehension'   // Story/article understanding
  | 'speech_beta';            // Speech practice (tracked separately, doesn't affect vocab)

/** Numeric encoding for storage */
export const TARGET_TYPE_MAP: Record<TargetType, number> = {
  word: 0,
  grammar: 1,
  passage_comprehension: 2,
  speech_beta: 3,
};

export const TARGET_TYPE_REVERSE: Record<number, TargetType> = {
  0: 'word',
  1: 'grammar',
  2: 'passage_comprehension',
  3: 'speech_beta',
};

// ═══════════════════════════════════════════════════════════════════════════
// EVENT SOURCES
// ═══════════════════════════════════════════════════════════════════════════

/** Where the learning event originated */
export type EventSource =
  // Direct vocabulary practice (high confidence)
  | 'flashcard'
  | 'quiz'
  | 'typing'
  // Lesson context (medium confidence)
  | 'lesson_vocab'
  | 'lesson_grammar'
  | 'lesson_fill_blank'
  | 'lesson_translation'
  | 'lesson_dialogue'         // Dialogue comprehension
  | 'lesson_sentence'         // Sentence building (drag/build)
  | 'lesson_listening'        // Listening with quiz
  // Story context (low confidence for vocab)
  | 'story_exposure'          // Passive listening/reading
  | 'story_mcq_vocab'         // Explicit vocab test in story
  | 'story_mcq_comprehension' // Comprehension question
  // AI Tutor
  | 'tutor_lesson'
  // Beta features (tracked separately, doesn't dilute main metrics)
  | 'speech_practice';        // Speech recognition (beta)

// ═══════════════════════════════════════════════════════════════════════════
// UNIFIED STRENGTH EVENT (Public API)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Unified event model for all learning interactions.
 * This is the public API - converted to TrackingRecord internally.
 */
export interface StrengthEvent {
  /** Target ID (vocab ID, grammar pattern ID, story ID) */
  targetId: string;
  /** What type of learning target */
  targetType: TargetType;
  /** Where this event originated */
  source: EventSource;
  /** Result: true=correct, false=wrong, null=passive exposure */
  correct: boolean | null;
  /** Weight multiplier (default from config, can override) */
  weight?: number;
  /** Time spent on this interaction (ms) */
  durationMs?: number;
  /** For MCQ: number of attempts (1-4) */
  attempts?: number;
  /** Session ID to group events */
  sessionId?: string;
  /** Additional metadata */
  metadata?: Record<string, any>;
}

// ═══════════════════════════════════════════════════════════════════════════
// MODE FLAGS (bitmask for internal storage)
// ═══════════════════════════════════════════════════════════════════════════

export const M = {
  FC: 1,                    // flashcard
  MC: 2,                    // multiple choice
  TP: 4,                    // typing
  LS: 8,                    // lesson
  TT: 16,                   // tutor
  ST: 32,                   // story
  EX: 64,                   // exposure (passive)
  SP: 128,                  // speech (beta)
} as const;

/** Map EventSource to mode flag */
export const SOURCE_TO_MODE: Record<EventSource, number> = {
  flashcard: M.FC,
  quiz: M.MC,
  typing: M.TP,
  lesson_vocab: M.LS,
  lesson_grammar: M.LS,
  lesson_fill_blank: M.LS,
  lesson_translation: M.LS,
  lesson_dialogue: M.LS,
  lesson_sentence: M.LS,
  lesson_listening: M.LS | M.MC,
  story_exposure: M.ST | M.EX,
  story_mcq_vocab: M.ST | M.MC,
  story_mcq_comprehension: M.ST | M.MC,
  tutor_lesson: M.TT,
  speech_practice: M.SP,
};

// ═══════════════════════════════════════════════════════════════════════════
// COMPUTED RESULTS (not stored)
// ═══════════════════════════════════════════════════════════════════════════

/** Queue item with computed score */
export interface QueueItem {
  tid: string;
  sc: number;               // score
}

/** Derived session data */
export interface SessionData {
  id: string;
  uid: string;
  st: number;               // start
  et: number;               // end
  ec: number;               // event count
  rc: number;               // result count (correct)
  ad: number;               // average duration
  tp: number;               // time period (0-3)
}

// ═══════════════════════════════════════════════════════════════════════════
// INTERNAL CONSTANTS (pre-calculated)
// ═══════════════════════════════════════════════════════════════════════════

/** Do not modify - derived values */
export const K = {
  // Time constants (ms)
  D: 86400000,              // day
  G: 1800000,               // gap threshold
  
  // Decay parameters
  // λ = ln(2) / half_life_ms = 0.693147 / (7 * 24 * 60 * 60 * 1000)
  L: 1.1457e-9,             // lambda (half-life 7 days)
  
  // Bounds
  ME: 50,                   // max events per target
  MD: 2592000000,           // max retention (30 days)
  
  // Schedule bounds
  EL: 1.3,                  // ease lower
  EU: 2.5,                  // ease upper
  ED: 2.0,                  // ease default
  IL: 1,                    // interval lower
  IU: 365,                  // interval upper
  
  // Speed threshold
  ST: 2000,                 // fast response threshold ms
  SB: 1.1,                  // speed bonus
  
  // Priority weights (indexed by delta + offset)
  LW: [0.6, 0.6, 0.8, 1.0, 1.15],  // level weights (-2, -1, 0, +1)
  FW: [0.0, 1.3, 1.0, 0.7],        // freshness weights (future, 0-3, 4-10, 11+)
  
  // Rescue params
  RD: 3,                    // rescue days
  RT: 50,                   // rescue threshold
  RM: 10,                   // rescue max
  
  // Critical floor
  CF: 15,
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// HELPER TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type RecordMap = Map<string, TrackingRecord[]>;
export type ScheduleMap = Map<string, ScheduleState>;
export type MetaMap = Map<string, TargetMeta>;

// ═══════════════════════════════════════════════════════════════════════════
// MCQ GRADUATED SCORING
// ═══════════════════════════════════════════════════════════════════════════

/** Quality bucket for MCQ attempts */
export type AttemptQuality = 'easy' | 'good' | 'hard' | 'fail';

/** Map attempts needed → quality bucket */
export function qualityFromAttempts(attempts: number): AttemptQuality {
  const clamped = Math.min(Math.max(attempts, 1), 4);
  if (clamped >= 4) return 'fail';
  if (clamped === 3) return 'hard';
  if (clamped === 2) return 'good';
  return 'easy';
}

/** Weight for strength calculation (how much this event affects metric) */
export const WEIGHT_BY_QUALITY: Record<AttemptQuality, number> = {
  easy: 1.0,   // 1st attempt correct → full positive signal
  good: 0.5,   // 2nd attempt correct → partial positive
  hard: 0.25,  // 3rd attempt correct → minimal positive
  fail: 1.0,   // Failed → full negative signal
};

/** Interval multiplier for SRS scheduling */
export const SRS_MULTIPLIER: Record<AttemptQuality, number> = {
  easy: 1.0,   // Full interval growth
  good: 0.7,   // Decent growth
  hard: 0.4,   // Small growth
  fail: 0,     // Reset (handled specially)
};

/** Ease factor adjustment per quality */
export const EASE_DELTA: Record<AttemptQuality, number> = {
  easy: +0.05,  // Getting easier
  good: 0,      // Stable
  hard: -0.05,  // Getting harder
  fail: -0.15,  // Significant penalty
};

