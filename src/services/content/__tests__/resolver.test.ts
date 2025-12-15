/**
 * Word Resolver Tests
 * 
 * Tests the vocabulary resolution from Smart Layer IDs to PracticeWord objects.
 */

import { createWordResolver, clearResolverCache } from '../resolver';

// Mock cache functions
const mockGetVocabByIds = jest.fn();
const mockGetVocabByLevel = jest.fn();

jest.mock('../cache', () => ({
  getVocabByIds: (...args: any[]) => mockGetVocabByIds(...args),
  getVocabByLevel: (...args: any[]) => mockGetVocabByLevel(...args),
}));

describe('Word Resolver', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    clearResolverCache();
  });

  const mockVocab = [
    { id: 'ni-hao', hanzi: '你好', pinyin: 'nǐ hǎo', english: 'Hello', category: 'greeting', hskLevel: 1, introLessonIndex: 1 },
    { id: 'xie-xie', hanzi: '谢谢', pinyin: 'xiè xie', english: 'Thank you', category: 'greeting', hskLevel: 1, introLessonIndex: 1 },
    { id: 'zai-jian', hanzi: '再见', pinyin: 'zài jiàn', english: 'Goodbye', category: 'greeting', hskLevel: 1, introLessonIndex: 2 },
    { id: 'wo', hanzi: '我', pinyin: 'wǒ', english: 'I/me', category: 'pronoun', hskLevel: 1, introLessonIndex: 1 },
    { id: 'ni', hanzi: '你', pinyin: 'nǐ', english: 'You', category: 'pronoun', hskLevel: 1, introLessonIndex: 1 },
  ];

  // ═══════════════════════════════════════════════════════════════════════════
  // BASIC RESOLUTION
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Basic Resolution', () => {
    it('resolves single word ID to PracticeWord', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(false);
      const result = await resolver(['ni-hao']);

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'ni-hao',
        hanzi: '你好',
        pinyin: 'nǐ hǎo',
        meaning: 'Hello',
      });
    });

    it('resolves multiple word IDs', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0], mockVocab[1]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(false);
      const result = await resolver(['ni-hao', 'xie-xie']);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('ni-hao');
      expect(result[1].id).toBe('xie-xie');
    });

    it('returns empty array for empty input', async () => {
      const resolver = createWordResolver(false);
      const result = await resolver([]);

      expect(result).toEqual([]);
      expect(mockGetVocabByIds).not.toHaveBeenCalled();
    });

    it('returns empty array when no vocab found', async () => {
      mockGetVocabByIds.mockResolvedValue([]);

      const resolver = createWordResolver(false);
      const result = await resolver(['unknown-id']);

      expect(result).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MCQ OPTIONS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('MCQ Options Generation', () => {
    it('includes MCQ options when enabled', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(true);
      const result = await resolver(['ni-hao']);

      expect(result[0].options).toBeDefined();
      expect(result[0].options).toHaveLength(4);
    });

    it('includes correct answer in options', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(true);
      const result = await resolver(['ni-hao']);

      expect(result[0].options).toContain('Hello');
    });

    it('does not include MCQ options when disabled', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(false);
      const result = await resolver(['ni-hao']);

      expect(result[0].options).toBeUndefined();
    });

    it('uses same category words as distractors when available', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]); // ni-hao (greeting)
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(true);
      const result = await resolver(['ni-hao']);

      // Options should include other greetings
      expect(result[0].options).toContain('Hello');
      // At least one option should be from same category
      const greetingWords = mockVocab
        .filter(v => v.category === 'greeting' && v.id !== 'ni-hao')
        .map(v => v.english);
      
      const hasGreetingDistractor = result[0].options!.some(
        opt => greetingWords.includes(opt)
      );
      expect(hasGreetingDistractor).toBe(true);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CACHING
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Level Vocabulary Caching', () => {
    it('caches level vocabulary for MCQ generation', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(true);
      
      // First call
      await resolver(['ni-hao']);
      expect(mockGetVocabByLevel).toHaveBeenCalledTimes(1);
      
      // Second call - should use cache
      await resolver(['xie-xie']);
      expect(mockGetVocabByLevel).toHaveBeenCalledTimes(1);
    });

    it('clearResolverCache clears the cache', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue(mockVocab);

      const resolver = createWordResolver(true);
      
      await resolver(['ni-hao']);
      expect(mockGetVocabByLevel).toHaveBeenCalledTimes(1);
      
      clearResolverCache();
      
      await resolver(['ni-hao']);
      expect(mockGetVocabByLevel).toHaveBeenCalledTimes(2);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PRACTICE WORD FORMAT
  // ═══════════════════════════════════════════════════════════════════════════

  describe('PracticeWord Format', () => {
    it('maps english to meaning', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue([]);

      const resolver = createWordResolver(false);
      const result = await resolver(['ni-hao']);

      expect(result[0].meaning).toBe('Hello');
    });

    it('includes all required fields', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockResolvedValue([]);

      const resolver = createWordResolver(false);
      const result = await resolver(['ni-hao']);

      expect(result[0]).toHaveProperty('id');
      expect(result[0]).toHaveProperty('hanzi');
      expect(result[0]).toHaveProperty('pinyin');
      expect(result[0]).toHaveProperty('meaning');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ERROR HANDLING
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Error Handling', () => {
    it('handles cache lookup errors gracefully', async () => {
      mockGetVocabByIds.mockRejectedValue(new Error('DB error'));

      const resolver = createWordResolver(false);
      
      await expect(resolver(['ni-hao'])).rejects.toThrow('DB error');
    });

    it('handles level lookup errors gracefully', async () => {
      mockGetVocabByIds.mockResolvedValue([mockVocab[0]]);
      mockGetVocabByLevel.mockRejectedValue(new Error('DB error'));

      const resolver = createWordResolver(true);
      
      await expect(resolver(['ni-hao'])).rejects.toThrow('DB error');
    });
  });
});

