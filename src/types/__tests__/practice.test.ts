/**
 * Practice Types Tests
 * 
 * Tests type guards and discriminated unions
 */

import type { 
  PracticeResult, 
  FlashcardResult, 
  McqResult, 
  TypingResult,
  PracticeWord 
} from '../practice';

describe('Practice Types', () => {
  describe('FlashcardResult', () => {
    it('has correct structure', () => {
      const result: FlashcardResult = {
        kind: 'flashcard',
        correct: true,
        durationMs: 2500,
      };

      expect(result.kind).toBe('flashcard');
      expect(result.correct).toBe(true);
      expect(result.durationMs).toBe(2500);
    });

    it('can represent incorrect answer', () => {
      const result: FlashcardResult = {
        kind: 'flashcard',
        correct: false,
        durationMs: 1000,
      };

      expect(result.correct).toBe(false);
    });
  });

  describe('McqResult', () => {
    it('has correct structure', () => {
      const result: McqResult = {
        kind: 'mcq',
        attempts: 2,
        durationMs: 5000,
      };

      expect(result.kind).toBe('mcq');
      expect(result.attempts).toBe(2);
      expect(result.durationMs).toBe(5000);
    });

    it('represents first-try success', () => {
      const result: McqResult = {
        kind: 'mcq',
        attempts: 1,
        durationMs: 3000,
      };

      expect(result.attempts).toBe(1);
    });

    it('represents failed (4 attempts = gave up)', () => {
      const result: McqResult = {
        kind: 'mcq',
        attempts: 4,
        durationMs: 15000,
      };

      expect(result.attempts).toBe(4);
    });
  });

  describe('TypingResult', () => {
    it('has correct structure', () => {
      const result: TypingResult = {
        kind: 'typing',
        correct: true,
        durationMs: 8000,
      };

      expect(result.kind).toBe('typing');
      expect(result.correct).toBe(true);
      expect(result.durationMs).toBe(8000);
    });
  });

  describe('PracticeResult Union', () => {
    it('can narrow by kind', () => {
      const results: PracticeResult[] = [
        { kind: 'flashcard', correct: true, durationMs: 1000 },
        { kind: 'mcq', attempts: 2, durationMs: 2000 },
        { kind: 'typing', correct: false, durationMs: 3000 },
      ];

      results.forEach(result => {
        if (result.kind === 'flashcard') {
          // TypeScript knows this is FlashcardResult
          expect(typeof result.correct).toBe('boolean');
        } else if (result.kind === 'mcq') {
          // TypeScript knows this is McqResult
          expect(typeof result.attempts).toBe('number');
        } else if (result.kind === 'typing') {
          // TypeScript knows this is TypingResult
          expect(typeof result.correct).toBe('boolean');
        }
      });
    });

    it('exhaustive check works', () => {
      const processResult = (result: PracticeResult): string => {
        switch (result.kind) {
          case 'flashcard':
            return result.correct ? 'flashcard-correct' : 'flashcard-wrong';
          case 'mcq':
            return result.attempts <= 3 ? 'mcq-passed' : 'mcq-failed';
          case 'typing':
            return result.correct ? 'typing-correct' : 'typing-wrong';
          default:
            // TypeScript will error if we add new kinds without handling them
            const _exhaustive: never = result;
            return _exhaustive;
        }
      };

      expect(processResult({ kind: 'flashcard', correct: true, durationMs: 1000 }))
        .toBe('flashcard-correct');
      expect(processResult({ kind: 'mcq', attempts: 2, durationMs: 2000 }))
        .toBe('mcq-passed');
      expect(processResult({ kind: 'mcq', attempts: 4, durationMs: 2000 }))
        .toBe('mcq-failed');
    });
  });

  describe('PracticeWord', () => {
    it('has required fields', () => {
      const word: PracticeWord = {
        id: 'word-123',
        hanzi: '你好',
        pinyin: 'nǐ hǎo',
        meaning: 'Hello',
      };

      expect(word.id).toBe('word-123');
      expect(word.hanzi).toBe('你好');
      expect(word.pinyin).toBe('nǐ hǎo');
      expect(word.meaning).toBe('Hello');
    });

    it('has optional MCQ fields', () => {
      const word: PracticeWord = {
        id: 'word-456',
        hanzi: '谢谢',
        pinyin: 'xiè xie',
        meaning: 'Thank you',
        options: ['Thank you', 'Sorry', 'Please', 'Excuse me'],
      };

      expect(word.options).toHaveLength(4);
      expect(word.options).toContain('Thank you');
    });

    it('has optional sentence context', () => {
      const word: PracticeWord = {
        id: 'word-789',
        hanzi: '再见',
        pinyin: 'zài jiàn',
        meaning: 'Goodbye',
        sentence: '再见，明天见。',
        sentencePinyin: 'Zàijiàn, míngtiān jiàn.',
        sentenceMeaning: 'Goodbye, see you tomorrow.',
      };

      expect(word.sentence).toBe('再见，明天见。');
      expect(word.sentencePinyin).toBe('Zàijiàn, míngtiān jiàn.');
      expect(word.sentenceMeaning).toBe('Goodbye, see you tomorrow.');
    });
  });
});

