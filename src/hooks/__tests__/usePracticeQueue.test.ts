/**
 * usePracticeQueue Logic Tests
 * 
 * Tests the core practice queue logic without React hooks:
 * - Queue loading logic
 * - Fallback behavior
 * - Result recording
 * - Progress tracking
 */

import type { PracticeWord, FlashcardResult, McqResult } from '../../types/practice';

// Test data
const MOCK_QUEUE_ITEMS = [
  { tid: 'word-1', sc: 45 },
  { tid: 'word-2', sc: 30 },
  { tid: 'word-3', sc: 60 },
];

const MOCK_WORDS: PracticeWord[] = [
  { id: 'word-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'Hello', options: ['Hello', 'Goodbye'] },
  { id: 'word-2', hanzi: '谢谢', pinyin: 'xiè xie', meaning: 'Thank you', options: ['Thank you', 'Sorry'] },
  { id: 'word-3', hanzi: '再见', pinyin: 'zài jiàn', meaning: 'Goodbye', options: ['Goodbye', 'Hello'] },
];

const FALLBACK_WORDS: PracticeWord[] = [
  { id: 'fallback-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'Hello' },
  { id: 'fallback-2', hanzi: '谢谢', pinyin: 'xiè xie', meaning: 'Thank you' },
  { id: 'fallback-3', hanzi: '再见', pinyin: 'zài jiàn', meaning: 'Goodbye' },
];

// Simulated queue state (what the hook manages)
interface QueueState {
  queue: PracticeWord[];
  currentIndex: number;
  isLoading: boolean;
  isFallback: boolean;
}

// Pure functions extracted from hook logic
const resolveQueueToWords = (
  queueItems: Array<{ tid: string }>,
  vocabulary: Map<string, PracticeWord>
): PracticeWord[] => {
  return queueItems
    .map(item => vocabulary.get(item.tid))
    .filter((w): w is PracticeWord => w !== undefined);
};

const calculateProgress = (currentIndex: number, queueLength: number): number => {
  if (queueLength === 0) return 0;
  return (currentIndex / queueLength) * 100;
};

const isQueueComplete = (currentIndex: number, queueLength: number): boolean => {
  return queueLength > 0 && currentIndex >= queueLength;
};

const shouldUseFallback = (params: {
  isEnabled: boolean;
  queueItems: unknown[];
  hasResolver: boolean;
}): boolean => {
  if (!params.isEnabled) return true;
  if (params.queueItems.length === 0) return true;
  if (!params.hasResolver) return true;
  return false;
};

const mapFlashcardToEvent = (wordId: string, result: FlashcardResult) => ({
  targetId: wordId,
  targetType: 'word' as const,
  mode: 'flashcard' as const,
  correct: result.correct,
  durationMs: result.durationMs,
});

const mapMcqToEvent = (wordId: string, result: McqResult) => ({
  targetId: wordId,
  targetType: 'word' as const,
  mode: 'quiz' as const,
  correct: result.attempts <= 3,
  durationMs: result.durationMs,
  attempts: result.attempts,
});

describe('usePracticeQueue Logic', () => {
  describe('Queue Resolution', () => {
    const vocabulary = new Map(MOCK_WORDS.map(w => [w.id, w]));

    it('resolves queue items to full word objects', () => {
      const words = resolveQueueToWords(MOCK_QUEUE_ITEMS, vocabulary);

      expect(words).toHaveLength(3);
      expect(words[0].id).toBe('word-1');
      expect(words[0].hanzi).toBe('你好');
    });

    it('filters out unknown words', () => {
      const itemsWithUnknown = [
        ...MOCK_QUEUE_ITEMS,
        { tid: 'word-unknown', sc: 50 },
      ];

      const words = resolveQueueToWords(itemsWithUnknown, vocabulary);

      expect(words).toHaveLength(3);  // Unknown filtered out
    });

    it('preserves queue order', () => {
      const words = resolveQueueToWords(MOCK_QUEUE_ITEMS, vocabulary);

      expect(words[0].id).toBe('word-1');
      expect(words[1].id).toBe('word-2');
      expect(words[2].id).toBe('word-3');
    });

    it('handles empty queue', () => {
      const words = resolveQueueToWords([], vocabulary);
      expect(words).toHaveLength(0);
    });

    it('handles empty vocabulary', () => {
      const words = resolveQueueToWords(MOCK_QUEUE_ITEMS, new Map());
      expect(words).toHaveLength(0);
    });
  });

  describe('Progress Calculation', () => {
    it('calculates 0% at start', () => {
      expect(calculateProgress(0, 10)).toBe(0);
    });

    it('calculates 50% at midpoint', () => {
      expect(calculateProgress(5, 10)).toBe(50);
    });

    it('calculates 100% at end', () => {
      expect(calculateProgress(10, 10)).toBe(100);
    });

    it('handles empty queue', () => {
      expect(calculateProgress(0, 0)).toBe(0);
    });

    it('calculates fractional progress', () => {
      expect(calculateProgress(1, 3)).toBeCloseTo(33.33, 1);
      expect(calculateProgress(2, 3)).toBeCloseTo(66.67, 1);
    });
  });

  describe('Completion Detection', () => {
    it('not complete at start', () => {
      expect(isQueueComplete(0, 10)).toBe(false);
    });

    it('not complete in middle', () => {
      expect(isQueueComplete(5, 10)).toBe(false);
    });

    it('complete when index equals length', () => {
      expect(isQueueComplete(10, 10)).toBe(true);
    });

    it('complete when index exceeds length', () => {
      expect(isQueueComplete(15, 10)).toBe(true);
    });

    it('not complete for empty queue', () => {
      // Empty queue is a special case - don't mark complete
      expect(isQueueComplete(0, 0)).toBe(false);
    });
  });

  describe('Fallback Decision', () => {
    it('uses fallback when disabled', () => {
      expect(shouldUseFallback({
        isEnabled: false,
        queueItems: MOCK_QUEUE_ITEMS,
        hasResolver: true,
      })).toBe(true);
    });

    it('uses fallback when queue empty', () => {
      expect(shouldUseFallback({
        isEnabled: true,
        queueItems: [],
        hasResolver: true,
      })).toBe(true);
    });

    it('uses fallback when no resolver', () => {
      expect(shouldUseFallback({
        isEnabled: true,
        queueItems: MOCK_QUEUE_ITEMS,
        hasResolver: false,
      })).toBe(true);
    });

    it('does not use fallback when all conditions met', () => {
      expect(shouldUseFallback({
        isEnabled: true,
        queueItems: MOCK_QUEUE_ITEMS,
        hasResolver: true,
      })).toBe(false);
    });
  });

  describe('Event Mapping - Flashcard', () => {
    it('maps correct flashcard', () => {
      const result: FlashcardResult = { kind: 'flashcard', correct: true, durationMs: 2500 };
      const event = mapFlashcardToEvent('word-123', result);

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
      const event = mapFlashcardToEvent('word-456', result);

      expect(event.correct).toBe(false);
      expect(event.mode).toBe('flashcard');
    });

    it('preserves duration accurately', () => {
      const result: FlashcardResult = { kind: 'flashcard', correct: true, durationMs: 12345 };
      const event = mapFlashcardToEvent('word-1', result);

      expect(event.durationMs).toBe(12345);
    });
  });

  describe('Event Mapping - MCQ', () => {
    it('maps 1st try as correct', () => {
      const result: McqResult = { kind: 'mcq', attempts: 1, durationMs: 3000 };
      const event = mapMcqToEvent('word-123', result);

      expect(event.correct).toBe(true);
      expect(event.attempts).toBe(1);
    });

    it('maps 2nd try as correct', () => {
      const result: McqResult = { kind: 'mcq', attempts: 2, durationMs: 5000 };
      const event = mapMcqToEvent('word-123', result);

      expect(event.correct).toBe(true);
      expect(event.attempts).toBe(2);
    });

    it('maps 3rd try as correct', () => {
      const result: McqResult = { kind: 'mcq', attempts: 3, durationMs: 8000 };
      const event = mapMcqToEvent('word-123', result);

      expect(event.correct).toBe(true);
      expect(event.attempts).toBe(3);
    });

    it('maps 4th try (failed) as incorrect', () => {
      const result: McqResult = { kind: 'mcq', attempts: 4, durationMs: 12000 };
      const event = mapMcqToEvent('word-123', result);

      expect(event.correct).toBe(false);
      expect(event.attempts).toBe(4);
    });

    it('uses quiz mode', () => {
      const result: McqResult = { kind: 'mcq', attempts: 1, durationMs: 3000 };
      const event = mapMcqToEvent('word-123', result);

      expect(event.mode).toBe('quiz');
    });
  });

  describe('State Transitions', () => {
    // Simulate state machine for queue
    const createInitialState = (): QueueState => ({
      queue: [],
      currentIndex: 0,
      isLoading: true,
      isFallback: false,
    });

    const loadSuccess = (state: QueueState, words: PracticeWord[]): QueueState => ({
      ...state,
      queue: words,
      isLoading: false,
      isFallback: false,
    });

    const loadFallback = (state: QueueState): QueueState => ({
      ...state,
      queue: FALLBACK_WORDS,
      isLoading: false,
      isFallback: true,
    });

    const advanceIndex = (state: QueueState): QueueState => ({
      ...state,
      currentIndex: state.currentIndex + 1,
    });

    const reset = (): QueueState => createInitialState();

    it('starts in loading state', () => {
      const state = createInitialState();
      expect(state.isLoading).toBe(true);
      expect(state.queue).toHaveLength(0);
    });

    it('transitions to loaded with words', () => {
      let state = createInitialState();
      state = loadSuccess(state, MOCK_WORDS);

      expect(state.isLoading).toBe(false);
      expect(state.queue).toHaveLength(3);
      expect(state.isFallback).toBe(false);
    });

    it('transitions to fallback', () => {
      let state = createInitialState();
      state = loadFallback(state);

      expect(state.isLoading).toBe(false);
      expect(state.isFallback).toBe(true);
      expect(state.queue).toHaveLength(FALLBACK_WORDS.length);
    });

    it('advances through queue', () => {
      let state = createInitialState();
      state = loadSuccess(state, MOCK_WORDS);

      expect(state.currentIndex).toBe(0);

      state = advanceIndex(state);
      expect(state.currentIndex).toBe(1);

      state = advanceIndex(state);
      expect(state.currentIndex).toBe(2);

      state = advanceIndex(state);
      expect(state.currentIndex).toBe(3);
      expect(isQueueComplete(state.currentIndex, state.queue.length)).toBe(true);
    });

    it('reset returns to initial', () => {
      let state = createInitialState();
      state = loadSuccess(state, MOCK_WORDS);
      state = advanceIndex(state);
      state = advanceIndex(state);

      state = reset();

      expect(state.isLoading).toBe(true);
      expect(state.currentIndex).toBe(0);
      expect(state.queue).toHaveLength(0);
    });
  });

  describe('Current Word Derivation', () => {
    const getCurrentWord = (queue: PracticeWord[], index: number): PracticeWord | undefined => {
      return queue[index];
    };

    it('returns first word at index 0', () => {
      const word = getCurrentWord(MOCK_WORDS, 0);
      expect(word?.id).toBe('word-1');
    });

    it('returns correct word at any index', () => {
      expect(getCurrentWord(MOCK_WORDS, 1)?.id).toBe('word-2');
      expect(getCurrentWord(MOCK_WORDS, 2)?.id).toBe('word-3');
    });

    it('returns undefined past end', () => {
      expect(getCurrentWord(MOCK_WORDS, 3)).toBeUndefined();
      expect(getCurrentWord(MOCK_WORDS, 100)).toBeUndefined();
    });

    it('returns undefined for empty queue', () => {
      expect(getCurrentWord([], 0)).toBeUndefined();
    });
  });

  describe('Recording Guard Logic', () => {
    const shouldSkipRecord = (params: {
      isFallback: boolean;
      currentWord: PracticeWord | undefined;
    }): boolean => {
      if (!params.currentWord) return true;
      if (params.isFallback) return true;
      return false;
    };

    it('skips when no current word', () => {
      expect(shouldSkipRecord({
        isFallback: false,
        currentWord: undefined,
      })).toBe(true);
    });

    it('skips for fallback words', () => {
      expect(shouldSkipRecord({
        isFallback: true,
        currentWord: MOCK_WORDS[0],
      })).toBe(true);
    });

    it('records for real words', () => {
      expect(shouldSkipRecord({
        isFallback: false,
        currentWord: MOCK_WORDS[0],
      })).toBe(false);
    });
  });
});

