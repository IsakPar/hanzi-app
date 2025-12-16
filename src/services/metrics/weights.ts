/**
 * Smart Layer Weight Configuration
 * 
 * Defines how much each event source affects target strength.
 * These can be tuned based on user behavior data.
 */

import type { EventSource, TargetType } from './types';

// ═══════════════════════════════════════════════════════════════════════════
// WEIGHT CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Weight by event source.
 * Higher = more impact on strength score.
 */
export const WEIGHT_BY_SOURCE: Record<EventSource, number> = {
  // Direct vocabulary practice (high confidence)
  flashcard: 1.0,
  quiz: 1.0,
  typing: 1.2,  // Production is harder than recognition
  
  // Lesson context (medium confidence)
  lesson_vocab: 0.8,
  lesson_grammar: 0.8,
  lesson_fill_blank: 0.9,
  lesson_translation: 0.7,
  lesson_dialogue: 0.6,          // Dialogue comprehension
  lesson_sentence: 0.9,          // Sentence building - production
  lesson_listening: 0.7,         // Listening quiz
  
  // Story context (low confidence for vocab)
  story_exposure: 0.2,           // Passive - very light
  story_mcq_vocab: 0.5,          // Explicit vocab test
  story_mcq_comprehension: 1.0,  // Full weight for comprehension target
  
  // AI Tutor
  tutor_lesson: 0.9,
  
  // Beta features (zero weight - tracked separately, doesn't affect main vocab metrics)
  speech_practice: 0.0,
};

/**
 * Composite strength calculation weights.
 * How much each category contributes to overall strength.
 */
export const COMPOSITE_WEIGHTS = {
  // For vocabulary strength
  word: {
    direct: 0.6,   // flashcard, quiz, typing
    lesson: 0.3,   // lesson blocks
    passive: 0.1,  // story exposure
  },
  // For grammar strength
  grammar: {
    direct: 0.0,   // No direct grammar drills yet
    lesson: 1.0,   // All from lessons
    passive: 0.0,
  },
  // For comprehension
  passage_comprehension: {
    direct: 0.0,
    lesson: 0.0,
    passive: 1.0,  // Story MCQs only
  },
} as const;

// ═══════════════════════════════════════════════════════════════════════════
// PASSIVE EXPOSURE LIMITS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Maximum passive exposure events per word per day.
 * Prevents gaming by replaying stories.
 */
export const MAX_PASSIVE_PER_WORD_PER_DAY = 3;

/**
 * Total passive weight cap per word per day.
 * 3 events × 0.2 weight = 0.6 max daily passive contribution
 */
export const MAX_PASSIVE_WEIGHT_PER_DAY = MAX_PASSIVE_PER_WORD_PER_DAY * WEIGHT_BY_SOURCE.story_exposure;

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get weight for an event, optionally with override.
 */
export function getEventWeight(source: EventSource, override?: number): number {
  if (override !== undefined) return override;
  return WEIGHT_BY_SOURCE[source] ?? 1.0;
}

/**
 * Check if a source is "direct" practice (high confidence).
 */
export function isDirectPractice(source: EventSource): boolean {
  return source === 'flashcard' || source === 'quiz' || source === 'typing';
}

/**
 * Check if a source is passive exposure.
 */
export function isPassiveExposure(source: EventSource): boolean {
  return source === 'story_exposure';
}

/**
 * Check if a source is from lesson context.
 */
export function isLessonSource(source: EventSource): boolean {
  return source.startsWith('lesson_');
}

/**
 * Get the category for composite strength calculation.
 */
export function getSourceCategory(source: EventSource): 'direct' | 'lesson' | 'passive' {
  if (isDirectPractice(source)) return 'direct';
  if (isLessonSource(source) || source === 'tutor_lesson') return 'lesson';
  return 'passive';
}

