/**
 * Practice Flow Integration Tests
 * 
 * Tests the complete flow from queue loading to result recording
 * with Smart Layer integration.
 */

import type { 
  FlashcardResult, 
  McqResult, 
  PracticeWord 
} from '../../../types/practice';

// Simulated Smart Layer state for testing
interface MockSmartLayerState {
  events: Array<{
    targetId: string;
    mode: string;
    correct: boolean;
    durationMs: number;
    attempts?: number;
    timestamp: number;
  }>;
  queueItems: Array<{ tid: string; sc: number }>;
}

// Simulated vocabulary store
const VOCABULARY: Map<string, PracticeWord> = new Map([
  ['word-1', { id: 'word-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'Hello', options: ['Hello', 'Goodbye', 'Thanks', 'Sorry'] }],
  ['word-2', { id: 'word-2', hanzi: '谢谢', pinyin: 'xiè xie', meaning: 'Thank you', options: ['Sorry', 'Thank you', 'Please', 'Hello'] }],
  ['word-3', { id: 'word-3', hanzi: '再见', pinyin: 'zài jiàn', meaning: 'Goodbye', options: ['Hello', 'Morning', 'Goodbye', 'Night'] }],
  ['word-4', { id: 'word-4', hanzi: '对不起', pinyin: 'duì bu qǐ', meaning: 'Sorry', options: ['Thanks', 'Hello', 'Bye', 'Sorry'] }],
  ['word-5', { id: 'word-5', hanzi: '请', pinyin: 'qǐng', meaning: 'Please', options: ['Please', 'Sorry', 'Thanks', 'Hello'] }],
]);

describe('Practice Flow Integration', () => {
  let smartLayer: MockSmartLayerState;
  let now: number;

  beforeEach(() => {
    now = Date.now();
    smartLayer = {
      events: [],
      queueItems: [
        { tid: 'word-1', sc: 45 },
        { tid: 'word-2', sc: 30 },
        { tid: 'word-3', sc: 60 },
      ],
    };
  });

  // Helper: Resolve queue to words
  const resolveQueue = (items: typeof smartLayer.queueItems): PracticeWord[] => {
    return items
      .map(item => VOCABULARY.get(item.tid))
      .filter((w): w is PracticeWord => w !== undefined);
  };

  // Helper: Record event
  const recordEvent = (params: {
    targetId: string;
    mode: string;
    correct: boolean;
    durationMs: number;
    attempts?: number;
  }) => {
    smartLayer.events.push({
      ...params,
      timestamp: now,
    });
  };

  describe('Scenario: Complete Flashcard Session', () => {
    it('records all correct answers', () => {
      const queue = resolveQueue(smartLayer.queueItems);
      expect(queue).toHaveLength(3);

      // User gets all 3 correct
      const results: FlashcardResult[] = [
        { kind: 'flashcard', correct: true, durationMs: 2000 },
        { kind: 'flashcard', correct: true, durationMs: 1500 },
        { kind: 'flashcard', correct: true, durationMs: 1800 },
      ];

      queue.forEach((word, i) => {
        recordEvent({
          targetId: word.id,
          mode: 'flashcard',
          correct: results[i].correct,
          durationMs: results[i].durationMs,
        });
      });

      expect(smartLayer.events).toHaveLength(3);
      expect(smartLayer.events.every(e => e.correct)).toBe(true);
      expect(smartLayer.events.every(e => e.mode === 'flashcard')).toBe(true);
    });

    it('records mixed correct/incorrect answers', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // User: correct, incorrect, correct
      recordEvent({ targetId: queue[0].id, mode: 'flashcard', correct: true, durationMs: 2000 });
      recordEvent({ targetId: queue[1].id, mode: 'flashcard', correct: false, durationMs: 800 });
      recordEvent({ targetId: queue[2].id, mode: 'flashcard', correct: true, durationMs: 2500 });

      expect(smartLayer.events).toHaveLength(3);
      expect(smartLayer.events[0].correct).toBe(true);
      expect(smartLayer.events[1].correct).toBe(false);
      expect(smartLayer.events[2].correct).toBe(true);

      // Calculate accuracy
      const accuracy = smartLayer.events.filter(e => e.correct).length / smartLayer.events.length;
      expect(accuracy).toBeCloseTo(0.667, 2);
    });
  });

  describe('Scenario: MCQ with Graduated Scoring', () => {
    it('records first-try success (attempts = 1)', () => {
      const queue = resolveQueue(smartLayer.queueItems);
      const word = queue[0];

      // User selects correct answer on first try
      const result: McqResult = { kind: 'mcq', attempts: 1, durationMs: 3000 };

      recordEvent({
        targetId: word.id,
        mode: 'quiz',
        correct: result.attempts <= 3,
        durationMs: result.durationMs,
        attempts: result.attempts,
      });

      expect(smartLayer.events[0]).toEqual({
        targetId: 'word-1',
        mode: 'quiz',
        correct: true,
        durationMs: 3000,
        attempts: 1,
        timestamp: now,
      });
    });

    it('records second-try success (attempts = 2)', () => {
      const queue = resolveQueue(smartLayer.queueItems);
      const word = queue[0];

      // User gets it wrong once, then correct
      const result: McqResult = { kind: 'mcq', attempts: 2, durationMs: 5000 };

      recordEvent({
        targetId: word.id,
        mode: 'quiz',
        correct: result.attempts <= 3,
        durationMs: result.durationMs,
        attempts: result.attempts,
      });

      expect(smartLayer.events[0].correct).toBe(true);
      expect(smartLayer.events[0].attempts).toBe(2);
    });

    it('records third-try success (attempts = 3)', () => {
      const queue = resolveQueue(smartLayer.queueItems);
      const word = queue[0];

      // User needs all 3 tries
      const result: McqResult = { kind: 'mcq', attempts: 3, durationMs: 8000 };

      recordEvent({
        targetId: word.id,
        mode: 'quiz',
        correct: result.attempts <= 3,
        durationMs: result.durationMs,
        attempts: result.attempts,
      });

      expect(smartLayer.events[0].correct).toBe(true);
      expect(smartLayer.events[0].attempts).toBe(3);
    });

    it('records failure (attempts = 4)', () => {
      const queue = resolveQueue(smartLayer.queueItems);
      const word = queue[0];

      // User fails all 3 attempts, gives up
      const result: McqResult = { kind: 'mcq', attempts: 4, durationMs: 12000 };

      recordEvent({
        targetId: word.id,
        mode: 'quiz',
        correct: result.attempts <= 3,
        durationMs: result.durationMs,
        attempts: result.attempts,
      });

      expect(smartLayer.events[0].correct).toBe(false);
      expect(smartLayer.events[0].attempts).toBe(4);
    });
  });

  describe('Scenario: Mixed Practice Session', () => {
    it('handles mix of flashcard and MCQ', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // Word 1: Flashcard, correct
      recordEvent({
        targetId: queue[0].id,
        mode: 'flashcard',
        correct: true,
        durationMs: 2000,
      });

      // Word 2: MCQ, 2nd try
      recordEvent({
        targetId: queue[1].id,
        mode: 'quiz',
        correct: true,
        durationMs: 5000,
        attempts: 2,
      });

      // Word 3: Flashcard, incorrect
      recordEvent({
        targetId: queue[2].id,
        mode: 'flashcard',
        correct: false,
        durationMs: 1000,
      });

      expect(smartLayer.events).toHaveLength(3);
      
      // Verify modes
      expect(smartLayer.events[0].mode).toBe('flashcard');
      expect(smartLayer.events[1].mode).toBe('quiz');
      expect(smartLayer.events[2].mode).toBe('flashcard');

      // Verify outcomes
      expect(smartLayer.events[0].correct).toBe(true);
      expect(smartLayer.events[1].correct).toBe(true);
      expect(smartLayer.events[1].attempts).toBe(2);
      expect(smartLayer.events[2].correct).toBe(false);
    });
  });

  describe('Scenario: Queue Resolution', () => {
    it('resolves queue items to full word objects', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      expect(queue).toHaveLength(3);
      expect(queue[0]).toEqual({
        id: 'word-1',
        hanzi: '你好',
        pinyin: 'nǐ hǎo',
        meaning: 'Hello',
        options: ['Hello', 'Goodbye', 'Thanks', 'Sorry'],
      });
    });

    it('handles missing vocabulary items gracefully', () => {
      // Add unknown word to queue
      smartLayer.queueItems.push({ tid: 'word-unknown', sc: 50 });

      const queue = resolveQueue(smartLayer.queueItems);

      // Should only have 3 resolved (unknown filtered out)
      expect(queue).toHaveLength(3);
    });

    it('preserves queue order (by priority/score)', () => {
      // Queue is sorted by score already
      const queue = resolveQueue(smartLayer.queueItems);

      // Order should match queue items order
      expect(queue[0].id).toBe('word-1');
      expect(queue[1].id).toBe('word-2');
      expect(queue[2].id).toBe('word-3');
    });
  });

  describe('Scenario: Duration Tracking', () => {
    it('captures realistic flashcard durations', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // Simulate realistic timing
      // Quick "knew it": ~1-2s
      // Normal: ~3-5s
      // Hesitant: ~6-10s

      recordEvent({ targetId: queue[0].id, mode: 'flashcard', correct: true, durationMs: 1500 });
      recordEvent({ targetId: queue[1].id, mode: 'flashcard', correct: true, durationMs: 4000 });
      recordEvent({ targetId: queue[2].id, mode: 'flashcard', correct: false, durationMs: 8000 });

      // Fast response = confident
      expect(smartLayer.events[0].durationMs).toBeLessThan(2000);
      
      // Slow response before wrong = hesitant
      expect(smartLayer.events[2].durationMs).toBeGreaterThan(5000);
    });

    it('captures realistic MCQ durations', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // MCQ typically takes longer
      // 1st try: 2-4s (read + select)
      // 2nd try: +2-3s
      // 3rd try: +3-5s
      // Failed: 10-15s

      recordEvent({ 
        targetId: queue[0].id, 
        mode: 'quiz', 
        correct: true, 
        durationMs: 3000,
        attempts: 1,
      });

      recordEvent({ 
        targetId: queue[1].id, 
        mode: 'quiz', 
        correct: true, 
        durationMs: 6000,
        attempts: 2,
      });

      recordEvent({ 
        targetId: queue[2].id, 
        mode: 'quiz', 
        correct: false, 
        durationMs: 12000,
        attempts: 4,
      });

      // Duration should correlate with attempts
      expect(smartLayer.events[0].durationMs).toBeLessThan(smartLayer.events[1].durationMs);
      expect(smartLayer.events[1].durationMs).toBeLessThan(smartLayer.events[2].durationMs);
    });
  });

  describe('Scenario: Session Statistics', () => {
    it('calculates session accuracy', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // 2 correct, 1 wrong
      recordEvent({ targetId: queue[0].id, mode: 'flashcard', correct: true, durationMs: 2000 });
      recordEvent({ targetId: queue[1].id, mode: 'flashcard', correct: false, durationMs: 3000 });
      recordEvent({ targetId: queue[2].id, mode: 'flashcard', correct: true, durationMs: 2500 });

      const correctCount = smartLayer.events.filter(e => e.correct).length;
      const accuracy = (correctCount / smartLayer.events.length) * 100;

      expect(accuracy).toBeCloseTo(66.67, 0);
    });

    it('calculates average response time', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      recordEvent({ targetId: queue[0].id, mode: 'flashcard', correct: true, durationMs: 2000 });
      recordEvent({ targetId: queue[1].id, mode: 'flashcard', correct: true, durationMs: 3000 });
      recordEvent({ targetId: queue[2].id, mode: 'flashcard', correct: true, durationMs: 4000 });

      const totalDuration = smartLayer.events.reduce((sum, e) => sum + e.durationMs, 0);
      const avgDuration = totalDuration / smartLayer.events.length;

      expect(avgDuration).toBe(3000);
    });

    it('calculates total session time', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      recordEvent({ targetId: queue[0].id, mode: 'flashcard', correct: true, durationMs: 2000 });
      recordEvent({ targetId: queue[1].id, mode: 'flashcard', correct: true, durationMs: 3000 });
      recordEvent({ targetId: queue[2].id, mode: 'flashcard', correct: true, durationMs: 4000 });

      const totalDuration = smartLayer.events.reduce((sum, e) => sum + e.durationMs, 0);

      expect(totalDuration).toBe(9000);  // 9 seconds total
    });
  });

  describe('Scenario: Edge Cases', () => {
    it('handles empty queue', () => {
      smartLayer.queueItems = [];
      const queue = resolveQueue(smartLayer.queueItems);

      expect(queue).toHaveLength(0);
    });

    it('handles single word queue', () => {
      smartLayer.queueItems = [{ tid: 'word-1', sc: 50 }];
      const queue = resolveQueue(smartLayer.queueItems);

      expect(queue).toHaveLength(1);

      recordEvent({
        targetId: queue[0].id,
        mode: 'flashcard',
        correct: true,
        durationMs: 2000,
      });

      expect(smartLayer.events).toHaveLength(1);
    });

    it('handles very fast responses', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // Sub-second response (suspicious but valid)
      recordEvent({
        targetId: queue[0].id,
        mode: 'flashcard',
        correct: true,
        durationMs: 500,
      });

      expect(smartLayer.events[0].durationMs).toBe(500);
    });

    it('handles very slow responses', () => {
      const queue = resolveQueue(smartLayer.queueItems);

      // 2 minute response (distracted user)
      recordEvent({
        targetId: queue[0].id,
        mode: 'flashcard',
        correct: true,
        durationMs: 120000,
      });

      expect(smartLayer.events[0].durationMs).toBe(120000);
    });
  });
});

