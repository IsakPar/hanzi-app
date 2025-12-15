/**
 * Queue Builders Tests
 * 
 * Tests the functions that generate word ID lists for different practice modes.
 */

import {
  getLearnQueue,
  getReviewQueue,
  getTestQueue,
  getLessonQueue,
} from '../queue-builders';

// Mock dependencies
jest.mock('../../metrics', () => ({
  getQueue: jest.fn(),
}));

jest.mock('../../metrics/storage', () => ({
  getDueItems: jest.fn(),
}));

jest.mock('../../content', () => ({
  getVocabByLevel: jest.fn(),
  getLesson: jest.fn(),
}));

import { getQueue } from '../../metrics';
import { getDueItems } from '../../metrics/storage';
import { getVocabByLevel, getLesson } from '../../content';

const mockGetQueue = getQueue as jest.MockedFunction<typeof getQueue>;
const mockGetDueItems = getDueItems as jest.MockedFunction<typeof getDueItems>;
const mockGetVocabByLevel = getVocabByLevel as jest.MockedFunction<typeof getVocabByLevel>;
const mockGetLesson = getLesson as jest.MockedFunction<typeof getLesson>;

describe('Queue Builders', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default: no cached vocab available unless a test overrides it.
    // This prevents getLearnQueue() (which may top up from cache) from throwing on undefined mocks.
    mockGetVocabByLevel.mockResolvedValue([]);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LEARN QUEUE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getLearnQueue', () => {
    it('returns array of word IDs from Smart Layer', async () => {
      mockGetQueue.mockResolvedValue([
        { tid: 'word-1', sc: 45 },
        { tid: 'word-2', sc: 30 },
        { tid: 'word-3', sc: 60 },
      ]);

      const result = await getLearnQueue(20);

      expect(result).toEqual(['word-1', 'word-2', 'word-3']);
      expect(mockGetQueue).toHaveBeenCalledWith(20);
    });

    it('respects limit parameter', async () => {
      mockGetQueue.mockResolvedValue([
        { tid: 'word-1', sc: 50 },
      ]);

      await getLearnQueue(10);

      expect(mockGetQueue).toHaveBeenCalledWith(10);
    });

    it('returns empty array when Smart Layer returns empty', async () => {
      mockGetQueue.mockResolvedValue([]);

      const result = await getLearnQueue(20);

      expect(result).toEqual([]);
    });

    it('returns empty array on error', async () => {
      mockGetQueue.mockRejectedValue(new Error('Smart Layer error'));

      const result = await getLearnQueue(20);

      expect(result).toEqual([]);
    });

    it('uses default limit of 20', async () => {
      mockGetQueue.mockResolvedValue([]);

      await getLearnQueue();

      expect(mockGetQueue).toHaveBeenCalledWith(20);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // REVIEW QUEUE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getReviewQueue', () => {
    const now = Date.now();

    it('returns word IDs from due items', async () => {
      mockGetDueItems.mockResolvedValue([
        { atomId: 'word-1', atomType: 0, dueDate: now - 1000 },
        { atomId: 'word-2', atomType: 0, dueDate: now - 2000 },
      ]);

      const result = await getReviewQueue(20);

      expect(result).toEqual(['word-1', 'word-2']);
    });

    it('passes current time and limit to getDueItems', async () => {
      mockGetDueItems.mockResolvedValue([]);

      await getReviewQueue(15);

      expect(mockGetDueItems).toHaveBeenCalledWith(
        expect.any(Number),  // now
        15
      );
    });

    it('returns empty array when nothing due', async () => {
      mockGetDueItems.mockResolvedValue([]);

      const result = await getReviewQueue(20);

      expect(result).toEqual([]);
    });

    it('returns empty array on error', async () => {
      mockGetDueItems.mockRejectedValue(new Error('DB error'));

      const result = await getReviewQueue(20);

      expect(result).toEqual([]);
    });

    it('uses default limit of 20', async () => {
      mockGetDueItems.mockResolvedValue([]);

      await getReviewQueue();

      expect(mockGetDueItems).toHaveBeenCalledWith(expect.any(Number), 20);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TEST QUEUE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getTestQueue', () => {
    const mockVocab = [
      { id: 'word-1', hanzi: '你', pinyin: 'nǐ', english: 'you', category: 'pronoun', hskLevel: 1, introLessonIndex: 1, wordAudioKey: null, exampleChinese: null, examplePinyin: null, exampleEnglish: null, exampleAudioKey: null },
      { id: 'word-2', hanzi: '好', pinyin: 'hǎo', english: 'good', category: 'adj', hskLevel: 1, introLessonIndex: 1, wordAudioKey: null, exampleChinese: null, examplePinyin: null, exampleEnglish: null, exampleAudioKey: null },
      { id: 'word-3', hanzi: '我', pinyin: 'wǒ', english: 'I', category: 'pronoun', hskLevel: 1, introLessonIndex: 2, wordAudioKey: null, exampleChinese: null, examplePinyin: null, exampleEnglish: null, exampleAudioKey: null },
      { id: 'word-4', hanzi: '是', pinyin: 'shì', english: 'to be', category: 'verb', hskLevel: 1, introLessonIndex: 3, wordAudioKey: null, exampleChinese: null, examplePinyin: null, exampleEnglish: null, exampleAudioKey: null },
      { id: 'word-5', hanzi: '的', pinyin: 'de', english: 'of', category: 'particle', hskLevel: 1, introLessonIndex: 5, wordAudioKey: null, exampleChinese: null, examplePinyin: null, exampleEnglish: null, exampleAudioKey: null },
    ];

    it('returns word IDs from vocabulary', async () => {
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const result = await getTestQueue(1, 5, 50);

      expect(result.length).toBeGreaterThan(0);
      expect(result.every(id => mockVocab.some(v => v.id === id))).toBe(true);
    });

    it('only includes words with introLessonIndex <= currentLessonIndex', async () => {
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      // Current lesson is 2, so word-4 (lesson 3) and word-5 (lesson 5) should be excluded
      const result = await getTestQueue(1, 2, 50);

      expect(result).not.toContain('word-4');
      expect(result).not.toContain('word-5');
      // Should contain words from lessons 1-2
      expect(result.length).toBeLessThanOrEqual(3);
    });

    it('returns max items as specified by limit', async () => {
      // Create large vocab
      const largeVocab = Array.from({ length: 100 }, (_, i) => ({
        id: `word-${i}`,
        hanzi: '字',
        pinyin: 'zì',
        english: 'character',
        category: 'noun',
        hskLevel: 1,
        introLessonIndex: 1,
        wordAudioKey: null,
        exampleChinese: null,
        examplePinyin: null,
        exampleEnglish: null,
        exampleAudioKey: null,
      }));
      mockGetVocabByLevel.mockResolvedValue(largeVocab);

      const result = await getTestQueue(1, 10, 50);

      expect(result.length).toBeLessThanOrEqual(50);
    });

    it('shuffles results (not always same order)', async () => {
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      // Run multiple times and check if order varies
      const results = await Promise.all([
        getTestQueue(1, 5, 50),
        getTestQueue(1, 5, 50),
        getTestQueue(1, 5, 50),
      ]);

      // At least one should be different (probabilistic, but very likely with 5 items)
      const allSame = results.every(r => 
        r.length === results[0].length && 
        r.every((id, i) => id === results[0][i])
      );
      
      // This might occasionally fail due to random chance, but very unlikely with 5! permutations
      // If it becomes flaky, we can remove this test
      expect(allSame).toBe(false);
    });

    it('returns empty array when no learned words', async () => {
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      // Current lesson is 0, no words have been learned
      const result = await getTestQueue(1, 0, 50);

      expect(result).toEqual([]);
    });

    it('returns empty array when vocab is empty', async () => {
      mockGetVocabByLevel.mockResolvedValue([]);

      const result = await getTestQueue(1, 5, 50);

      expect(result).toEqual([]);
    });

    it('returns empty array on error', async () => {
      mockGetVocabByLevel.mockRejectedValue(new Error('Cache error'));

      const result = await getTestQueue(1, 5, 50);

      expect(result).toEqual([]);
    });

    it('calls getVocabByLevel with correct HSK level', async () => {
      mockGetVocabByLevel.mockResolvedValue([]);

      await getTestQueue(3, 5, 50);

      expect(mockGetVocabByLevel).toHaveBeenCalledWith(3);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LESSON QUEUE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getLessonQueue', () => {
    it('returns targetVocabulary for specific lesson', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Introduction',
        description: null,
        hskLevel: 1,
        targetVocabulary: ['word-1', 'word-2', 'word-3'],
      });

      const result = await getLessonQueue(1, 1);

      expect(result).toContain('word-1');
      expect(result).toContain('word-2');
      expect(result).toContain('word-3');
    });

    it('calls getLesson with correct parameters', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-5',
        lessonNumber: 5,
        title: 'Family',
        description: null,
        hskLevel: 2,
        targetVocabulary: [],
      });

      await getLessonQueue(2, 5);

      expect(mockGetLesson).toHaveBeenCalledWith(2, 5);
    });

    it('returns empty array for non-existent lesson', async () => {
      mockGetLesson.mockResolvedValue(null);

      const result = await getLessonQueue(1, 99);

      expect(result).toEqual([]);
    });

    it('returns empty array when lesson has no targetVocabulary', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Empty Lesson',
        description: null,
        hskLevel: 1,
        targetVocabulary: [],
      });

      const result = await getLessonQueue(1, 1);

      expect(result).toEqual([]);
    });

    it('returns empty array on error', async () => {
      mockGetLesson.mockRejectedValue(new Error('Cache error'));

      const result = await getLessonQueue(1, 1);

      expect(result).toEqual([]);
    });

    // Practice Data (Alternatives + Connected Words)
    it('includes slot alternatives when practiceData is present', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Family',
        description: null,
        hskLevel: 1,
        targetVocabulary: ['mama', 'baba'],
        practiceData: {
          slots: [
            { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['women', 'ni', 'ta'] },
            { wordId: 'de', hanzi: '的', position: 1, isFocus: true, alternatives: [] },
          ],
          connectedWords: ['gege', 'jiejie'],
        },
      });

      const result = await getLessonQueue(1, 1);

      // Core words
      expect(result).toContain('mama');
      expect(result).toContain('baba');
      // Slot alternatives
      expect(result).toContain('women');
      expect(result).toContain('ni');
      expect(result).toContain('ta');
      // Connected words
      expect(result).toContain('gege');
      expect(result).toContain('jiejie');
    });

    it('dedupes word IDs', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Test',
        description: null,
        hskLevel: 1,
        targetVocabulary: ['word-1', 'word-2'],
        practiceData: {
          slots: [
            { wordId: 'word-1', hanzi: '字', position: 0, isFocus: false, alternatives: ['word-2'] }, // word-2 is duplicate
          ],
          connectedWords: ['word-1'], // word-1 is duplicate
        },
      });

      const result = await getLessonQueue(1, 1);

      // Should be deduped
      const uniqueCount = new Set(result).size;
      expect(result.length).toBe(uniqueCount);
    });

    it('respects maxItems limit', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Test',
        description: null,
        hskLevel: 1,
        targetVocabulary: Array.from({ length: 20 }, (_, i) => `word-${i}`),
        practiceData: {
          slots: [],
          connectedWords: Array.from({ length: 20 }, (_, i) => `connected-${i}`),
        },
      });

      const result = await getLessonQueue(1, 1, { maxItems: 10 });

      expect(result.length).toBeLessThanOrEqual(10);
    });

    it('skips alternatives when includeAlternatives is false', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Family',
        description: null,
        hskLevel: 1,
        targetVocabulary: ['mama', 'baba'],
        practiceData: {
          slots: [
            { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['women', 'ni'] },
          ],
          connectedWords: ['gege'],
        },
      });

      const result = await getLessonQueue(1, 1, { includeAlternatives: false });

      // Only core words
      expect(result).toContain('mama');
      expect(result).toContain('baba');
      // No alternatives
      expect(result).not.toContain('women');
      expect(result).not.toContain('ni');
      expect(result).not.toContain('gege');
    });

    it('works without practiceData (backward compat)', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Old Lesson',
        description: null,
        hskLevel: 1,
        targetVocabulary: ['word-1', 'word-2'],
        // No practiceData
      });

      const result = await getLessonQueue(1, 1);

      expect(result).toContain('word-1');
      expect(result).toContain('word-2');
      expect(result.length).toBe(2);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // INTEGRATION: Queue IDs are strings
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Queue ID format', () => {
    it('getLearnQueue returns string IDs', async () => {
      mockGetQueue.mockResolvedValue([{ tid: 'abc-123', sc: 50 }]);
      
      const result = await getLearnQueue(10);
      
      expect(typeof result[0]).toBe('string');
    });

    it('getReviewQueue returns string IDs', async () => {
      mockGetDueItems.mockResolvedValue([
        { atomId: 'xyz-456', atomType: 0, dueDate: Date.now() }
      ]);
      
      const result = await getReviewQueue(10);
      
      expect(typeof result[0]).toBe('string');
    });

    it('getTestQueue returns string IDs', async () => {
      mockGetVocabByLevel.mockResolvedValue([
        { id: 'word-789', hanzi: '字', pinyin: 'zì', english: 'char', category: 'noun', hskLevel: 1, introLessonIndex: 1, wordAudioKey: null, exampleChinese: null, examplePinyin: null, exampleEnglish: null, exampleAudioKey: null }
      ]);
      
      const result = await getTestQueue(1, 5, 10);
      
      expect(typeof result[0]).toBe('string');
    });

    it('getLessonQueue returns string IDs', async () => {
      mockGetLesson.mockResolvedValue({
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Test',
        description: null,
        hskLevel: 1,
        targetVocabulary: ['id-abc', 'id-def'],
      });
      
      const result = await getLessonQueue(1, 1);
      
      expect(typeof result[0]).toBe('string');
    });
  });
});

