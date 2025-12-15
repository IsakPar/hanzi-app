/**
 * Content Cache Tests
 * 
 * Tests the SQLite content cache for vocabulary and lessons.
 */

// Mock expo-sqlite before importing cache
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

// Import after mocking
import type { HskLevelDownload, LessonPracticeData } from '../types';

describe('Content Cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset module to clear cached db instance
    jest.resetModules();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LESSON STORAGE WITH PRACTICE DATA
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Lesson Storage with Practice Data', () => {
    const mockDownload: HskLevelDownload = {
      hskLevel: 1,
      contentVersion: 'v1.0.0',
      schemaVersion: 1,
      downloadedAt: '2024-01-01T00:00:00Z',
      vocabulary: [
        {
          id: 'wo',
          hanzi: '我',
          pinyin: 'wǒ',
          english: 'I/me',
          category: 'pronoun',
          hskLevel: 1,
          introLessonIndex: 1,
          wordAudioR2Key: null,
          exampleChinese: null,
          examplePinyin: null,
          exampleEnglish: null,
          exampleAudioR2Key: null,
        },
      ],
      lessons: [
        {
          id: 'lesson-1',
          lessonNumber: 1,
          title: 'Introduction',
          description: 'Basic greetings',
          targetVocabulary: ['wo', 'ni'],
          practiceData: {
            slots: [
              { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['women', 'ni', 'ta'] },
              { wordId: 'de', hanzi: '的', position: 1, isFocus: true, alternatives: [] },
            ],
            connectedWords: ['mama', 'baba'],
          },
        },
      ],
      stats: {
        totalWords: 1,
        totalLessons: 1,
      },
    };

    it('stores practiceData as JSON', async () => {
      const { storeHskLevel } = await import('../cache');
      
      await storeHskLevel(mockDownload);

      // Check that runAsync was called with JSON stringified practiceData
      const insertCalls = mockDb.runAsync.mock.calls.filter(
        (call: any[]) => call[0].includes('INSERT INTO lesson_cache')
      );
      
      expect(insertCalls.length).toBeGreaterThan(0);
      
      // The practice_data should be a JSON string
      const practiceDataArg = insertCalls[0][1][6]; // 7th argument is practice_data
      expect(typeof practiceDataArg).toBe('string');
      expect(JSON.parse(practiceDataArg)).toMatchObject({
        slots: expect.any(Array),
        connectedWords: expect.any(Array),
      });
    });

    it('stores null when practiceData is undefined', async () => {
      const downloadWithoutPractice: HskLevelDownload = {
        ...mockDownload,
        lessons: [
          {
            id: 'lesson-2',
            lessonNumber: 2,
            title: 'Numbers',
            description: null,
            targetVocabulary: ['yi', 'er'],
            // No practiceData
          },
        ],
      };

      const { storeHskLevel } = await import('../cache');
      
      await storeHskLevel(downloadWithoutPractice);

      const insertCalls = mockDb.runAsync.mock.calls.filter(
        (call: any[]) => call[0].includes('INSERT INTO lesson_cache')
      );
      
      expect(insertCalls.length).toBeGreaterThan(0);
      
      // The practice_data should be null
      const practiceDataArg = insertCalls[0][1][6];
      expect(practiceDataArg).toBeNull();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LESSON RETRIEVAL WITH PRACTICE DATA
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Lesson Retrieval with Practice Data', () => {
    const mockPracticeData: LessonPracticeData = {
      slots: [
        { wordId: 'wo', hanzi: '我', position: 0, isFocus: false, alternatives: ['women', 'ni'] },
      ],
      connectedWords: ['mama', 'baba'],
    };

    it('parses practiceData from JSON when present', async () => {
      mockDb.getAllAsync.mockResolvedValue([
        {
          id: 'lesson-1',
          lesson_number: 1,
          title: 'Introduction',
          description: null,
          hsk_level: 1,
          target_vocabulary: '["wo", "ni"]',
          practice_data: JSON.stringify(mockPracticeData),
        },
      ]);

      const { getLessonsByLevel } = await import('../cache');
      const lessons = await getLessonsByLevel(1);

      expect(lessons[0].practiceData).toBeDefined();
      expect(lessons[0].practiceData!.slots).toHaveLength(1);
      expect(lessons[0].practiceData!.connectedWords).toEqual(['mama', 'baba']);
    });

    it('returns undefined practiceData when null in DB', async () => {
      mockDb.getAllAsync.mockResolvedValue([
        {
          id: 'lesson-2',
          lesson_number: 2,
          title: 'Numbers',
          description: null,
          hsk_level: 1,
          target_vocabulary: '["yi", "er"]',
          practice_data: null,
        },
      ]);

      const { getLessonsByLevel } = await import('../cache');
      const lessons = await getLessonsByLevel(1);

      expect(lessons[0].practiceData).toBeUndefined();
    });

    it('getLesson also returns practiceData', async () => {
      mockDb.getFirstAsync.mockResolvedValue({
        id: 'lesson-1',
        lesson_number: 1,
        title: 'Introduction',
        description: 'Basic greetings',
        hsk_level: 1,
        target_vocabulary: '["wo", "ni"]',
        practice_data: JSON.stringify(mockPracticeData),
      });

      const { getLesson } = await import('../cache');
      const lesson = await getLesson(1, 1);

      expect(lesson).not.toBeNull();
      expect(lesson!.practiceData).toBeDefined();
      expect(lesson!.practiceData!.slots[0].wordId).toBe('wo');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SCHEMA
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Schema', () => {
    it('includes practice_data column in lesson_cache table', async () => {
      // Import and trigger a DB operation to initialize schema
      const { getLessonsByLevel } = await import('../cache');
      mockDb.getAllAsync.mockResolvedValue([]);
      
      // This call triggers getDb() which initializes the schema
      await getLessonsByLevel(1);

      // Check that execAsync was called with schema that includes practice_data
      const schemaCalls = mockDb.execAsync.mock.calls;
      
      expect(schemaCalls.length).toBeGreaterThan(0);
      
      const schemaSQL = schemaCalls[0][0];
      expect(schemaSQL).toContain('practice_data TEXT');
    });
  });
});

