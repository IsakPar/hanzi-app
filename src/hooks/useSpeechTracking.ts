/**
 * useSpeechTracking Hook
 * 
 * Tracks speech practice results separately from main vocabulary metrics.
 * This is a "beta" feature - results are recorded for analytics but don't
 * affect the main SRS/strength calculations.
 */

import { useCallback, useRef } from 'react';
import { useMetrics } from '../context/MetricsContext';
import type { StrengthEvent } from '../services/metrics';

// ═══════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════

export interface SpeechResult {
  /** The Chinese text that was practiced */
  targetText: string;
  /** Score 0-100 */
  score: number;
  /** Did the user pass the threshold? */
  passed: boolean;
  /** Time spent on this attempt (ms) */
  durationMs: number;
  /** Number of attempts on this word/phrase */
  attemptNumber?: number;
  /** Detailed feedback for analytics */
  feedback?: {
    grade?: string;
    feedbackKey?: string;
    perSyllableScores?: number[];
  };
}

// ═══════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════

export function useSpeechTracking(lessonId: string) {
  const { recordEvent, isEnabled } = useMetrics();
  const sessionIdRef = useRef<string>(`speech_${lessonId}_${Date.now()}`);
  const attemptCountRef = useRef<Map<string, number>>(new Map());

  /**
   * Track a speech practice result.
   * This records to the Smart Layer but with:
   * - targetType: 'speech_beta' (separate from vocab)
   * - source: 'speech_practice'
   * - weight: 0 (doesn't affect main metrics)
   */
  const trackSpeechResult = useCallback(async (result: SpeechResult) => {
    if (!isEnabled) {
      console.log('[SpeechTracking] Smart Layer disabled, skipping');
      return;
    }

    // Track attempt count per target
    const currentAttempts = attemptCountRef.current.get(result.targetText) || 0;
    attemptCountRef.current.set(result.targetText, currentAttempts + 1);

    const event: StrengthEvent = {
      // Use speech: prefix to namespace these IDs separately
      targetId: `speech:${result.targetText}`,
      targetType: 'speech_beta',
      source: 'speech_practice',
      correct: result.passed,
      durationMs: result.durationMs,
      weight: 0, // Zero weight - doesn't affect main vocab metrics
      sessionId: sessionIdRef.current,
      metadata: {
        lessonId,
        score: result.score,
        text: result.targetText,
        attemptNumber: result.attemptNumber || currentAttempts + 1,
        grade: result.feedback?.grade,
        feedbackKey: result.feedback?.feedbackKey,
        perSyllableScores: result.feedback?.perSyllableScores,
      },
    };

    console.log('[SpeechTracking] Recording speech result:', {
      text: result.targetText,
      score: result.score,
      passed: result.passed,
      attemptNumber: event.metadata?.attemptNumber,
    });

    try {
      await recordEvent(event);
    } catch (err) {
      console.error('[SpeechTracking] Failed to record:', err);
    }
  }, [lessonId, isEnabled, recordEvent]);

  /**
   * Reset attempt counts (e.g., when lesson restarts)
   */
  const resetAttemptCounts = useCallback(() => {
    attemptCountRef.current.clear();
    sessionIdRef.current = `speech_${lessonId}_${Date.now()}`;
  }, [lessonId]);

  /**
   * Get current attempt count for a target
   */
  const getAttemptCount = useCallback((targetText: string): number => {
    return attemptCountRef.current.get(targetText) || 0;
  }, []);

  return {
    trackSpeechResult,
    resetAttemptCounts,
    getAttemptCount,
    sessionId: sessionIdRef.current,
  };
}

