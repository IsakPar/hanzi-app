/**
 * useLessonTracking Hook
 * 
 * Tracks lesson block interactions for the Smart Layer.
 * Handles the mapping of block types to appropriate tracking events.
 */

import { useCallback, useRef } from 'react';
import { useMetrics } from '../context/MetricsContext';
import type { StrengthEvent, EventSource } from '../services/metrics';
import type { LessonBlock } from '../types/lesson';

// ═══════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════

export interface BlockResult {
  /** Was the response correct? */
  correct: boolean;
  /** Time spent on the block (ms) */
  durationMs: number;
  /** For MCQ: number of attempts */
  attempts?: number;
  /** Target vocab ID (if applicable) */
  targetVocabId?: string;
  /** Target grammar pattern ID (if applicable) */
  targetGrammarId?: string;
}

// ═══════════════════════════════════════════════════════════════════
// BLOCK TYPE TO EVENT SOURCE MAPPING
// ═══════════════════════════════════════════════════════════════════

type TrackableBlockType = 
  | 'vocabulary' 
  | 'grammar' 
  | 'quiz' 
  | 'fill_blank' 
  | 'translation' 
  | 'match' 
  | 'scramble' 
  | 'intruder';

const BLOCK_TO_SOURCE: Record<TrackableBlockType, EventSource> = {
  vocabulary: 'lesson_vocab',
  grammar: 'lesson_grammar',
  quiz: 'lesson_vocab',
  fill_blank: 'lesson_fill_blank',
  translation: 'lesson_translation',
  match: 'lesson_vocab',
  scramble: 'lesson_grammar',
  intruder: 'lesson_vocab',
};

// AI Tutor uses different source for better tracking
const TUTOR_BLOCK_TO_SOURCE: Record<TrackableBlockType, EventSource> = {
  vocabulary: 'tutor_lesson',
  grammar: 'tutor_lesson',
  quiz: 'tutor_lesson',
  fill_blank: 'tutor_lesson',
  translation: 'tutor_lesson',
  match: 'tutor_lesson',
  scramble: 'tutor_lesson',
  intruder: 'tutor_lesson',
};

export type TrackingMode = 'lesson' | 'tutor';

// Blocks that don't produce tracking events
const NON_TRACKABLE_BLOCKS = [
  'hero',
  'listening',
  'speaking',
  'speech_practice_v2',
  'reading',
  'summary',
];

// ═══════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════

export function useLessonTracking(lessonId: string, mode: TrackingMode = 'lesson') {
  const { recordEvent, isEnabled } = useMetrics();
  const startTimeRef = useRef<number>(Date.now());
  const sessionIdRef = useRef<string>(`${mode}_${lessonId}_${Date.now()}`);
  
  // Use appropriate source mapping based on mode
  const sourceMap = mode === 'tutor' ? TUTOR_BLOCK_TO_SOURCE : BLOCK_TO_SOURCE;

  /**
   * Reset the block timer (call when block changes)
   */
  const resetBlockTimer = useCallback(() => {
    startTimeRef.current = Date.now();
  }, []);

  /**
   * Get duration since last reset
   */
  const getBlockDuration = useCallback((): number => {
    return Date.now() - startTimeRef.current;
  }, []);

  /**
   * Track a block completion event
   */
  const trackBlockCompletion = useCallback(async (
    block: LessonBlock,
    result: BlockResult
  ) => {
    // Skip non-trackable blocks
    if (NON_TRACKABLE_BLOCKS.includes(block.type)) {
      console.log('[LessonTracking] Skipping non-trackable block:', block.type);
      return;
    }

    // Skip if Smart Layer is disabled
    if (!isEnabled) {
      console.log('[LessonTracking] Smart Layer disabled, skipping track');
      return;
    }

    const source = sourceMap[block.type as TrackableBlockType];
    if (!source) {
      console.log('[LessonTracking] Unknown block type:', block.type);
      return;
    }

    // Determine target ID and type
    let targetId: string | undefined;
    let targetType: 'word' | 'grammar' = 'word';

    // Try to get target from result first, then from block data
    if (result.targetVocabId) {
      targetId = result.targetVocabId;
      targetType = 'word';
    } else if (result.targetGrammarId) {
      targetId = result.targetGrammarId;
      targetType = 'grammar';
    } else if (block.type === 'vocabulary') {
      // Vocabulary blocks have items array - use the first item's hanzi as ID
      const vocabBlock = block as any;
      if (vocabBlock.items && vocabBlock.items.length > 0) {
        targetId = vocabBlock.items[0].hanzi;
        targetType = 'word';
      }
    } else if (block.type === 'grammar') {
      // Grammar blocks - use title as identifier
      const grammarBlock = block as any;
      targetId = grammarBlock.title || grammarBlock.id;
      targetType = 'grammar';
    } else if (block.type === 'quiz') {
      // Quiz blocks - extract from question if it contains hanzi
      const quizBlock = block as any;
      // Try to extract first Chinese character/word from question
      const hanziMatch = quizBlock.question?.match(/[\u4e00-\u9fff]+/);
      if (hanziMatch) {
        targetId = hanziMatch[0];
        targetType = 'word';
      }
    } else if ('targetVocabId' in block) {
      targetId = (block as any).targetVocabId;
      targetType = 'word';
    }

    if (!targetId) {
      console.log('[LessonTracking] No target ID found for block:', block.type);
      return;
    }

    const event: StrengthEvent = {
      targetId,
      targetType,
      source,
      correct: result.correct,
      durationMs: result.durationMs,
      attempts: result.attempts,
      sessionId: sessionIdRef.current,
      metadata: {
        lessonId,
        blockType: block.type,
        blockId: (block as any).id,
      },
    };

    console.log('[LessonTracking] Recording event:', {
      targetId,
      targetType,
      source,
      correct: result.correct,
    });

    try {
      await recordEvent(event);
    } catch (err) {
      console.error('[LessonTracking] Failed to record event:', err);
    }
  }, [lessonId, isEnabled, recordEvent]);

  /**
   * Track a simple "viewed" event for educational blocks
   */
  const trackBlockViewed = useCallback(async (block: LessonBlock) => {
    // For now, we don't track passive viewing of educational blocks
    // This could be added later for exposure tracking
    console.log('[LessonTracking] Block viewed:', block.type);
  }, []);

  return {
    trackBlockCompletion,
    trackBlockViewed,
    resetBlockTimer,
    getBlockDuration,
    sessionId: sessionIdRef.current,
  };
}

