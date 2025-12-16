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
  | 'pattern'
  | 'quiz' 
  | 'fill_blank' 
  | 'translation' 
  | 'match' 
  | 'scramble' 
  | 'intruder'
  | 'dialogue'
  | 'drag_sentence'
  | 'build_sentence'
  | 'listening';

const BLOCK_TO_SOURCE: Record<TrackableBlockType, EventSource> = {
  vocabulary: 'lesson_vocab',
  grammar: 'lesson_grammar',
  pattern: 'lesson_grammar',
  quiz: 'lesson_vocab',
  fill_blank: 'lesson_fill_blank',
  translation: 'lesson_translation',
  match: 'lesson_vocab',
  scramble: 'lesson_grammar',
  intruder: 'lesson_vocab',
  dialogue: 'lesson_dialogue',
  drag_sentence: 'lesson_sentence',
  build_sentence: 'lesson_sentence',
  listening: 'lesson_listening',
};

// AI Tutor uses different source for better tracking
const TUTOR_BLOCK_TO_SOURCE: Record<TrackableBlockType, EventSource> = {
  vocabulary: 'tutor_lesson',
  grammar: 'tutor_lesson',
  pattern: 'tutor_lesson',
  quiz: 'tutor_lesson',
  fill_blank: 'tutor_lesson',
  translation: 'tutor_lesson',
  match: 'tutor_lesson',
  scramble: 'tutor_lesson',
  intruder: 'tutor_lesson',
  dialogue: 'tutor_lesson',
  drag_sentence: 'tutor_lesson',
  build_sentence: 'tutor_lesson',
  listening: 'tutor_lesson',
};

export type TrackingMode = 'lesson' | 'tutor';

// Blocks that don't produce tracking events (educational/display only)
// NOTE: speech_practice_v2 is tracked separately via useSpeechTracking
const NON_TRACKABLE_BLOCKS = [
  'hero',
  'speaking',              // Basic speaking - no scoring
  'speech_practice_v2',    // Tracked separately via useSpeechTracking (beta)
  'reading',               // Passive reading
  'summary',               // End of lesson summary
  'explain',               // Educational explanation
  'tip',                   // Tips/hints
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
    const blockData = block as any;

    // Try to get target from result first (blocks can pass explicit IDs)
    if (result.targetVocabId) {
      targetId = result.targetVocabId;
      targetType = 'word';
    } else if (result.targetGrammarId) {
      targetId = result.targetGrammarId;
      targetType = 'grammar';
    } else {
      // Extract from block data based on type
      switch (block.type) {
        case 'vocabulary':
          // Use first item's hanzi
          if (blockData.items?.[0]?.hanzi) {
            targetId = blockData.items[0].hanzi;
            targetType = 'word';
          }
          break;
          
        case 'grammar':
        case 'pattern':
          // Grammar/pattern - use title
          targetId = blockData.title || blockData.content?.title || blockData.id;
          targetType = 'grammar';
          break;
          
        case 'quiz':
          // Extract hanzi from question
          const quizHanzi = blockData.question?.match(/[\u4e00-\u9fff]+/);
          if (quizHanzi) {
            targetId = quizHanzi[0];
            targetType = 'word';
          }
          break;
          
        case 'fill_blank':
          // Use the correct option (the word being tested)
          targetId = blockData.correctOption;
          targetType = 'word';
          break;
          
        case 'translation':
          // Extract hanzi from source sentence
          const transHanzi = blockData.sourceSentence?.match(/[\u4e00-\u9fff]+/);
          if (transHanzi) {
            targetId = transHanzi[0];
            targetType = 'word';
          }
          break;
          
        case 'match':
          // Use first pair's left value (usually hanzi)
          if (blockData.pairs?.[0]?.left) {
            targetId = blockData.pairs[0].left;
            targetType = 'word';
          }
          break;
          
        case 'scramble':
        case 'drag_sentence':
          // Use the correct sentence (joined)
          if (blockData.correctOrder?.length > 0) {
            targetId = blockData.correctOrder.join('');
            targetType = 'grammar'; // Sentence construction
          }
          break;
          
        case 'build_sentence':
          // Use the correct answer
          targetId = blockData.correctAnswer;
          targetType = 'word';
          break;
          
        case 'intruder':
          // Use the non-intruder words joined
          const validSegments = blockData.segments?.filter((s: any) => !s.isIntruder);
          if (validSegments?.length > 0) {
            targetId = validSegments.map((s: any) => s.text || s.hanzi).join('');
            targetType = 'word';
          }
          break;
          
        case 'dialogue':
          // Use first exchange's hanzi as identifier
          if (blockData.exchanges?.[0]?.hanzi) {
            targetId = blockData.exchanges[0].hanzi;
            targetType = 'grammar'; // Dialogue = grammar/comprehension
          }
          break;
          
        case 'listening':
          // Use correct option
          targetId = blockData.correctOption;
          targetType = 'word';
          break;
          
        default:
          // Fallback: check for targetVocabId property
          if ('targetVocabId' in block) {
            targetId = blockData.targetVocabId;
            targetType = 'word';
          }
      }
    }

    if (!targetId) {
      console.log('[LessonTracking] No target ID found for block:', block.type, 'data:', Object.keys(blockData));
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

