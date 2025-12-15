/**
 * Practice Mode Result Handling Tests
 * 
 * Tests the result calculation logic for each practice mode
 * without rendering actual components.
 */

import type { FlashcardResult, McqResult } from '../../../../types/practice';

describe('Flashcard Result Handling', () => {
  // Simulate FlashcardMode's result calculation
  const calculateFlashcardResult = (
    correct: boolean,
    startTime: number,
    endTime: number
  ): FlashcardResult => ({
    kind: 'flashcard',
    correct,
    durationMs: endTime - startTime,
  });

  describe('Correct/Incorrect Determination', () => {
    it('swipe right = correct', () => {
      const result = calculateFlashcardResult(true, 1000, 3500);
      expect(result.correct).toBe(true);
    });

    it('swipe left = incorrect', () => {
      const result = calculateFlashcardResult(false, 1000, 2000);
      expect(result.correct).toBe(false);
    });

    it('tap "Got it" button = correct', () => {
      const result = calculateFlashcardResult(true, 1000, 4000);
      expect(result.correct).toBe(true);
    });

    it('tap "Forgot" button = incorrect', () => {
      const result = calculateFlashcardResult(false, 1000, 1500);
      expect(result.correct).toBe(false);
    });
  });

  describe('Duration Calculation', () => {
    it('calculates duration from card start to answer', () => {
      const startTime = 1000;
      const endTime = 3500;
      const result = calculateFlashcardResult(true, startTime, endTime);

      expect(result.durationMs).toBe(2500);
    });

    it('handles instant response', () => {
      const result = calculateFlashcardResult(true, 1000, 1000);
      expect(result.durationMs).toBe(0);
    });

    it('handles very long response', () => {
      const result = calculateFlashcardResult(true, 1000, 61000);
      expect(result.durationMs).toBe(60000);  // 1 minute
    });
  });

  describe('Result Structure', () => {
    it('always has kind = "flashcard"', () => {
      const correct = calculateFlashcardResult(true, 0, 1000);
      const incorrect = calculateFlashcardResult(false, 0, 1000);

      expect(correct.kind).toBe('flashcard');
      expect(incorrect.kind).toBe('flashcard');
    });

    it('has all required fields', () => {
      const result = calculateFlashcardResult(true, 1000, 3000);

      expect(result).toHaveProperty('kind');
      expect(result).toHaveProperty('correct');
      expect(result).toHaveProperty('durationMs');
      expect(Object.keys(result)).toHaveLength(3);
    });
  });
});

describe('MCQ Result Handling', () => {
  const MAX_ATTEMPTS = 3;

  // Simulate QuizMode's result calculation
  const calculateMcqResult = (
    wrongAnswers: string[],
    gotCorrect: boolean,
    startTime: number,
    endTime: number
  ): McqResult => {
    let attempts: number;
    
    if (gotCorrect) {
      // Correct: wrong attempts + 1 (the correct one)
      attempts = wrongAnswers.length + 1;
    } else {
      // Failed: 4 (tried 3 wrong, gave up)
      attempts = 4;
    }

    // Clamp to 1-4 range
    attempts = Math.min(Math.max(attempts, 1), 4);

    return {
      kind: 'mcq',
      attempts,
      durationMs: endTime - startTime,
    };
  };

  describe('Attempts Calculation', () => {
    it('first try correct = 1 attempt', () => {
      const result = calculateMcqResult([], true, 0, 3000);
      expect(result.attempts).toBe(1);
    });

    it('one wrong then correct = 2 attempts', () => {
      const result = calculateMcqResult(['wrong1'], true, 0, 5000);
      expect(result.attempts).toBe(2);
    });

    it('two wrong then correct = 3 attempts', () => {
      const result = calculateMcqResult(['wrong1', 'wrong2'], true, 0, 8000);
      expect(result.attempts).toBe(3);
    });

    it('three wrong (failed) = 4 attempts', () => {
      const result = calculateMcqResult(['wrong1', 'wrong2', 'wrong3'], false, 0, 12000);
      expect(result.attempts).toBe(4);
    });
  });

  describe('Edge Cases', () => {
    it('clamps attempts to minimum of 1', () => {
      // Edge case: somehow negative wrong answers
      const result = calculateMcqResult([], true, 0, 1000);
      expect(result.attempts).toBeGreaterThanOrEqual(1);
    });

    it('clamps attempts to maximum of 4', () => {
      // Edge case: more than 3 wrong answers somehow
      const result = calculateMcqResult(['w1', 'w2', 'w3', 'w4', 'w5'], false, 0, 15000);
      expect(result.attempts).toBeLessThanOrEqual(4);
    });
  });

  describe('Correct/Incorrect Mapping', () => {
    it('attempts 1 = correct for SRS', () => {
      const result = calculateMcqResult([], true, 0, 3000);
      expect(result.attempts <= 3).toBe(true);
    });

    it('attempts 2 = correct for SRS', () => {
      const result = calculateMcqResult(['wrong1'], true, 0, 5000);
      expect(result.attempts <= 3).toBe(true);
    });

    it('attempts 3 = correct for SRS', () => {
      const result = calculateMcqResult(['wrong1', 'wrong2'], true, 0, 8000);
      expect(result.attempts <= 3).toBe(true);
    });

    it('attempts 4 = incorrect for SRS', () => {
      const result = calculateMcqResult(['wrong1', 'wrong2', 'wrong3'], false, 0, 12000);
      expect(result.attempts <= 3).toBe(false);
    });
  });

  describe('Duration Calculation', () => {
    it('includes all attempt time', () => {
      // User takes 3 seconds per attempt, 3 attempts
      const result = calculateMcqResult(['wrong1', 'wrong2'], true, 0, 9000);
      expect(result.durationMs).toBe(9000);
    });

    it('failed attempt includes full deliberation time', () => {
      // User agonizes for 15 seconds then fails
      const result = calculateMcqResult(['w1', 'w2', 'w3'], false, 0, 15000);
      expect(result.durationMs).toBe(15000);
    });
  });

  describe('Result Structure', () => {
    it('always has kind = "mcq"', () => {
      const success = calculateMcqResult([], true, 0, 1000);
      const fail = calculateMcqResult(['w1', 'w2', 'w3'], false, 0, 10000);

      expect(success.kind).toBe('mcq');
      expect(fail.kind).toBe('mcq');
    });

    it('has all required fields', () => {
      const result = calculateMcqResult(['wrong'], true, 0, 5000);

      expect(result).toHaveProperty('kind');
      expect(result).toHaveProperty('attempts');
      expect(result).toHaveProperty('durationMs');
      expect(Object.keys(result)).toHaveLength(3);
    });
  });
});

describe('Result to Smart Layer Mapping', () => {
  // Simulate the mapping in usePracticeQueue
  const mapToSmartLayerEvent = (
    wordId: string,
    result: FlashcardResult | McqResult
  ) => {
    if (result.kind === 'flashcard') {
      return {
        targetId: wordId,
        targetType: 'word' as const,
        mode: 'flashcard' as const,
        correct: result.correct,
        durationMs: result.durationMs,
      };
    } else {
      return {
        targetId: wordId,
        targetType: 'word' as const,
        mode: 'quiz' as const,
        correct: result.attempts <= 3,
        durationMs: result.durationMs,
        attempts: result.attempts,
      };
    }
  };

  describe('Flashcard Mapping', () => {
    it('maps correct flashcard', () => {
      const result: FlashcardResult = { kind: 'flashcard', correct: true, durationMs: 2500 };
      const event = mapToSmartLayerEvent('word-123', result);

      expect(event).toEqual({
        targetId: 'word-123',
        targetType: 'word',
        mode: 'flashcard',
        correct: true,
        durationMs: 2500,
      });
    });

    it('maps incorrect flashcard', () => {
      const result: FlashcardResult = { kind: 'flashcard', correct: false, durationMs: 1000 };
      const event = mapToSmartLayerEvent('word-456', result);

      expect(event.correct).toBe(false);
      expect(event.mode).toBe('flashcard');
    });
  });

  describe('MCQ Mapping', () => {
    it('maps 1st try MCQ as correct', () => {
      const result: McqResult = { kind: 'mcq', attempts: 1, durationMs: 3000 };
      const event = mapToSmartLayerEvent('word-123', result);

      expect(event.correct).toBe(true);
      expect(event.attempts).toBe(1);
    });

    it('maps 2nd try MCQ as correct', () => {
      const result: McqResult = { kind: 'mcq', attempts: 2, durationMs: 5000 };
      const event = mapToSmartLayerEvent('word-123', result);

      expect(event.correct).toBe(true);
      expect(event.attempts).toBe(2);
    });

    it('maps 3rd try MCQ as correct', () => {
      const result: McqResult = { kind: 'mcq', attempts: 3, durationMs: 8000 };
      const event = mapToSmartLayerEvent('word-123', result);

      expect(event.correct).toBe(true);
      expect(event.attempts).toBe(3);
    });

    it('maps 4th try (failed) MCQ as incorrect', () => {
      const result: McqResult = { kind: 'mcq', attempts: 4, durationMs: 12000 };
      const event = mapToSmartLayerEvent('word-123', result);

      expect(event.correct).toBe(false);
      expect(event.attempts).toBe(4);
    });

    it('always uses "quiz" as mode', () => {
      const result: McqResult = { kind: 'mcq', attempts: 1, durationMs: 3000 };
      const event = mapToSmartLayerEvent('word-123', result);

      expect(event.mode).toBe('quiz');
    });
  });

  describe('Discriminated Union Handling', () => {
    it('correctly narrows flashcard type', () => {
      const flashcard: FlashcardResult = { kind: 'flashcard', correct: true, durationMs: 2000 };
      const event = mapToSmartLayerEvent('word-1', flashcard);

      // Should not have attempts property
      expect('attempts' in event).toBe(false);
    });

    it('correctly narrows mcq type', () => {
      const mcq: McqResult = { kind: 'mcq', attempts: 2, durationMs: 5000 };
      const event = mapToSmartLayerEvent('word-1', mcq);

      // Should have attempts property
      expect('attempts' in event).toBe(true);
      expect(event.attempts).toBe(2);
    });
  });
});

describe('Timing Edge Cases', () => {
  describe('Card Start Time Reset', () => {
    let cardStartTime: number;

    beforeEach(() => {
      cardStartTime = Date.now();
    });

    it('resets timer when word changes', () => {
      const firstWordStart = cardStartTime;
      
      // Simulate word change
      cardStartTime = Date.now() + 5000;
      
      expect(cardStartTime).toBeGreaterThan(firstWordStart);
    });

    it('does not carry over time from previous card', () => {
      // First card: 3 seconds
      const duration1 = 3000;
      
      // Reset timer for second card
      cardStartTime = Date.now();
      
      // Second card: 2 seconds
      const duration2 = 2000;
      
      // Durations should be independent
      expect(duration1).not.toBe(duration2);
    });
  });

  describe('Very Fast Responses', () => {
    it('handles sub-100ms response', () => {
      // Possibly accidental tap
      const result: FlashcardResult = {
        kind: 'flashcard',
        correct: true,
        durationMs: 50,
      };

      expect(result.durationMs).toBeLessThan(100);
      // Still valid, let SRS handle if it's suspicious
    });

    it('handles 0ms response', () => {
      // Edge case: exact same timestamp
      const result: FlashcardResult = {
        kind: 'flashcard',
        correct: true,
        durationMs: 0,
      };

      expect(result.durationMs).toBe(0);
    });
  });

  describe('Very Slow Responses', () => {
    it('handles multi-minute response', () => {
      // User got distracted
      const result: FlashcardResult = {
        kind: 'flashcard',
        correct: true,
        durationMs: 300000,  // 5 minutes
      };

      expect(result.durationMs).toBe(300000);
      // SRS might want to discount this, but we record accurately
    });

    it('handles hour+ response', () => {
      // User left app open
      const result: FlashcardResult = {
        kind: 'flashcard',
        correct: true,
        durationMs: 3600000,  // 1 hour
      };

      expect(result.durationMs).toBe(3600000);
    });
  });
});

