/**
 * useStoryTracking Hook
 * 
 * Tracks story listening for the Smart Layer.
 * Handles:
 * - Passive exposure (listening to sentences)
 * - Story MCQ results (comprehension or vocab tests)
 */

import { useCallback, useRef } from 'react';
import { useMetrics } from '../context/MetricsContext';
import type { StrengthEvent } from '../services/metrics';
import type { StorySentence, StoryVocab } from '../services/stories';

// ═══════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════

export interface StoryMcqResult {
  /** Was the answer correct? */
  correct: boolean;
  /** Time spent (ms) */
  durationMs: number;
  /** Number of attempts (for graduated scoring) */
  attempts?: number;
  /** Is this an explicit vocabulary test? */
  isVocabTest: boolean;
  /** The vocab word being tested (if isVocabTest) */
  answerVocabId?: string;
}

// ═══════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════

export function useStoryTracking(storyId: string) {
  const { recordEvent, recordEvents, isEnabled } = useMetrics();
  const sessionIdRef = useRef<string>(`story_${storyId}_${Date.now()}`);
  
  // Track which sentences have been listened to this session
  const listenedSentences = useRef<Set<string>>(new Set());

  /**
   * Track passive exposure to a sentence.
   * Records exposure for each vocabulary word in the sentence.
   * 
   * @param sentence The sentence that was listened to
   * @param vocabulary Vocabulary words that appear in this sentence
   */
  const trackSentenceExposure = useCallback(async (
    sentence: StorySentence,
    vocabulary: StoryVocab[]
  ) => {
    // Skip if already tracked this sentence this session
    if (listenedSentences.current.has(sentence.id)) {
      console.log('[StoryTracking] Sentence already tracked:', sentence.id);
      return;
    }
    
    // Skip if Smart Layer disabled
    if (!isEnabled) {
      console.log('[StoryTracking] Smart Layer disabled');
      return;
    }

    // Mark as tracked
    listenedSentences.current.add(sentence.id);

    // Filter vocabulary to only words in this sentence
    const wordsInSentence = vocabulary.filter(v => 
      sentence.chinese.includes(v.hanzi)
    );

    if (wordsInSentence.length === 0) {
      console.log('[StoryTracking] No vocab words found in sentence');
      return;
    }

    // Create exposure events for each word
    const events: StrengthEvent[] = wordsInSentence.map(vocab => ({
      targetId: vocab.vocabId,
      targetType: 'word' as const,
      source: 'story_exposure' as const,
      correct: null,  // Passive exposure, no correct/incorrect
      sessionId: sessionIdRef.current,
      metadata: {
        storyId,
        sentenceId: sentence.id,
        hanzi: vocab.hanzi,
      },
    }));

    console.log('[StoryTracking] Recording exposure for', events.length, 'words');

    try {
      await recordEvents(events);
    } catch (err) {
      console.error('[StoryTracking] Failed to record exposure:', err);
    }
  }, [storyId, isEnabled, recordEvents]);

  /**
   * Track a story MCQ result.
   * 
   * For comprehension questions: tracks against storyId as passage_comprehension
   * For vocab questions: tracks against the vocab word
   */
  const trackMcqResult = useCallback(async (result: StoryMcqResult) => {
    if (!isEnabled) {
      console.log('[StoryTracking] Smart Layer disabled');
      return;
    }

    if (result.isVocabTest && result.answerVocabId) {
      // Explicit vocabulary test in story context
      const event: StrengthEvent = {
        targetId: result.answerVocabId,
        targetType: 'word',
        source: 'story_mcq_vocab',
        correct: result.correct,
        durationMs: result.durationMs,
        attempts: result.attempts,
        sessionId: sessionIdRef.current,
        metadata: { storyId },
      };

      console.log('[StoryTracking] Recording vocab MCQ:', {
        vocabId: result.answerVocabId,
        correct: result.correct,
      });

      try {
        await recordEvent(event);
      } catch (err) {
        console.error('[StoryTracking] Failed to record vocab MCQ:', err);
      }
    } else {
      // Comprehension question - track at story level
      const event: StrengthEvent = {
        targetId: storyId,
        targetType: 'passage_comprehension',
        source: 'story_mcq_comprehension',
        correct: result.correct,
        durationMs: result.durationMs,
        attempts: result.attempts,
        sessionId: sessionIdRef.current,
        metadata: { storyId },
      };

      console.log('[StoryTracking] Recording comprehension MCQ:', {
        storyId,
        correct: result.correct,
      });

      try {
        await recordEvent(event);
      } catch (err) {
        console.error('[StoryTracking] Failed to record comprehension MCQ:', err);
      }
    }
  }, [storyId, isEnabled, recordEvent]);

  /**
   * Reset session (for when user restarts story)
   */
  const resetSession = useCallback(() => {
    sessionIdRef.current = `story_${storyId}_${Date.now()}`;
    listenedSentences.current.clear();
    console.log('[StoryTracking] Session reset');
  }, [storyId]);

  return {
    trackSentenceExposure,
    trackMcqResult,
    resetSession,
    sessionId: sessionIdRef.current,
  };
}

