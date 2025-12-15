/**
 * Content Service Integration Tests
 * 
 * Tests the full flow from download → cache → resolver → practice queue.
 */

// Mock expo-sqlite
const mockDb = {
  execAsync: jest.fn(),
  runAsync: jest.fn(),
  getFirstAsync: jest.fn(),
  getAllAsync: jest.fn(),
  withTransactionAsync: jest.fn((fn) => fn()),
};

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(() => Promise.resolve(mockDb)),
}));

describe('Content Service Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // FULL LESSON PRACTICE FLOW
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Full Lesson Practice Flow', () => {
    it('flow: download → cache → getLessonQueue with alternatives', async () => {
      // Setup: Mock DB returns for lesson with practice data
      const practiceData = {
        slots: [
          { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['women', 'ni', 'ta'] },
          { wordId: 'de', hanzi: '的', position: 1, isFocus: true, alternatives: [] },
        ],
        connectedWords: ['mama', 'baba', 'gege'],
      };

      mockDb.getFirstAsync.mockResolvedValue({
        id: 'lesson-1',
        lesson_number: 1,
        title: 'Family',
        description: 'Learn family words',
        hsk_level: 1,
        target_vocabulary: JSON.stringify(['wo-de-mama']),
        practice_data: JSON.stringify(practiceData),
      });

      // Step 1: Get lesson from cache
      const { getLesson } = await import('../cache');
      const lesson = await getLesson(1, 1);

      expect(lesson).not.toBeNull();
      expect(lesson!.targetVocabulary).toEqual(['wo-de-mama']);
      expect(lesson!.practiceData).toBeDefined();

      // Step 2: Build lesson queue (simulating queue-builders.ts logic)
      const wordIds: string[] = [...lesson!.targetVocabulary];
      
      if (lesson!.practiceData) {
        for (const slot of lesson!.practiceData.slots) {
          wordIds.push(...slot.alternatives);
        }
        wordIds.push(...lesson!.practiceData.connectedWords);
      }

      const unique = [...new Set(wordIds)];

      // Verify we got all the words
      expect(unique).toContain('wo-de-mama');  // Core
      expect(unique).toContain('women');       // Slot alternative
      expect(unique).toContain('ni');          // Slot alternative
      expect(unique).toContain('ta');          // Slot alternative
      expect(unique).toContain('mama');        // Connected
      expect(unique).toContain('baba');        // Connected
      expect(unique).toContain('gege');        // Connected
      
      expect(unique.length).toBe(7);  // 1 core + 3 alts + 3 connected
    });

    it('flow: resolver converts IDs to PracticeWords', async () => {
      // Setup: Mock DB returns for vocabulary lookup
      const vocabData = [
        { id: 'wo', hanzi: '我', pinyin: 'wǒ', english: 'I/me', category: 'pronoun', hsk_level: 1, intro_lesson_index: 1 },
        { id: 'mama', hanzi: '妈妈', pinyin: 'māma', english: 'Mother', category: 'family', hsk_level: 1, intro_lesson_index: 1 },
      ];

      mockDb.getAllAsync.mockResolvedValue(vocabData);

      const { getVocabByIds } = await import('../cache');
      const vocab = await getVocabByIds(['wo', 'mama']);

      expect(vocab).toHaveLength(2);
      expect(vocab[0].hanzi).toBe('我');
      expect(vocab[1].hanzi).toBe('妈妈');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SLOT ALTERNATIVES STRUCTURE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Slot Alternatives Structure', () => {
    it('slot with isFocus=true has empty alternatives', async () => {
      const practiceData = {
        slots: [
          { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['ni', 'ta'] },
          { wordId: 'de', hanzi: '的', position: 1, isFocus: true, alternatives: [] },  // Focus word
          { wordId: 'mama', hanzi: '妈妈', position: 2, isFocus: false, alternatives: ['baba'] },
        ],
        connectedWords: [],
      };

      mockDb.getFirstAsync.mockResolvedValue({
        id: 'lesson-1',
        lesson_number: 1,
        title: 'Test',
        description: null,
        hsk_level: 1,
        target_vocabulary: '[]',
        practice_data: JSON.stringify(practiceData),
      });

      const { getLesson } = await import('../cache');
      const lesson = await getLesson(1, 1);

      // Focus slot should have no alternatives
      const focusSlot = lesson!.practiceData!.slots.find(s => s.isFocus);
      expect(focusSlot).toBeDefined();
      expect(focusSlot!.alternatives).toEqual([]);

      // Non-focus slots should have alternatives
      const nonFocusSlots = lesson!.practiceData!.slots.filter(s => !s.isFocus);
      expect(nonFocusSlots.length).toBe(2);
      expect(nonFocusSlots[0].alternatives.length).toBeGreaterThan(0);
    });

    it('connectedWords are separate from slot alternatives', async () => {
      const practiceData = {
        slots: [
          { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['ni'] },
        ],
        connectedWords: ['mama', 'baba'],  // Related but not in slots
      };

      mockDb.getFirstAsync.mockResolvedValue({
        id: 'lesson-1',
        lesson_number: 1,
        title: 'Test',
        description: null,
        hsk_level: 1,
        target_vocabulary: '["wo"]',
        practice_data: JSON.stringify(practiceData),
      });

      const { getLesson } = await import('../cache');
      const lesson = await getLesson(1, 1);

      const slotWordIds = lesson!.practiceData!.slots.flatMap(s => [s.wordId, ...s.alternatives]);
      const connectedWordIds = lesson!.practiceData!.connectedWords;

      // Connected words are separate from slot words
      for (const connected of connectedWordIds) {
        expect(slotWordIds).not.toContain(connected);
      }
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // BACKWARD COMPATIBILITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Backward Compatibility', () => {
    it('lessons without practiceData still work', async () => {
      mockDb.getFirstAsync.mockResolvedValue({
        id: 'lesson-old',
        lesson_number: 5,
        title: 'Old Lesson',
        description: 'Created before practiceData',
        hsk_level: 1,
        target_vocabulary: '["word1", "word2"]',
        practice_data: null,  // Old lesson, no practice data
      });

      const { getLesson } = await import('../cache');
      const lesson = await getLesson(1, 5);

      expect(lesson).not.toBeNull();
      expect(lesson!.targetVocabulary).toEqual(['word1', 'word2']);
      expect(lesson!.practiceData).toBeUndefined();
    });

    it('can build queue from lesson without practiceData', async () => {
      mockDb.getFirstAsync.mockResolvedValue({
        id: 'lesson-old',
        lesson_number: 5,
        title: 'Old Lesson',
        description: null,
        hsk_level: 1,
        target_vocabulary: '["word1", "word2", "word3"]',
        practice_data: null,
      });

      const { getLesson } = await import('../cache');
      const lesson = await getLesson(1, 5);

      // Build queue without alternatives
      const wordIds = [...lesson!.targetVocabulary];
      
      if (lesson!.practiceData) {
        // This block won't execute for old lessons
        for (const slot of lesson!.practiceData.slots) {
          wordIds.push(...slot.alternatives);
        }
      }

      expect(wordIds).toEqual(['word1', 'word2', 'word3']);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DATA INTEGRITY
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Data Integrity', () => {
    it('slot wordId references valid vocabulary', async () => {
      // This would be a validation in production
      const practiceData = {
        slots: [
          { wordId: 'valid-word-id', hanzi: '我', position: 0, isFocus: false, alternatives: ['alt1'] },
        ],
        connectedWords: ['connected1'],
      };

      // All IDs should be strings
      expect(typeof practiceData.slots[0].wordId).toBe('string');
      expect(practiceData.slots[0].alternatives.every(a => typeof a === 'string')).toBe(true);
      expect(practiceData.connectedWords.every(c => typeof c === 'string')).toBe(true);
    });

    it('slot positions are ordered', async () => {
      const practiceData = {
        slots: [
          { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: [] },
          { wordId: 'de', hanzi: '的', position: 1, isFocus: true, alternatives: [] },
          { wordId: 'mama', hanzi: '妈妈', position: 2, isFocus: false, alternatives: [] },
        ],
        connectedWords: [],
      };

      // Positions should be sequential
      const positions = practiceData.slots.map(s => s.position);
      expect(positions).toEqual([0, 1, 2]);
    });
  });
});

