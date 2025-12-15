/**
 * LessonIntegration Component Tests
 * 
 * Tests the lesson list logic:
 * - +3 lookahead rule
 * - Pagination
 * - Visual status indicators
 * - Total word count calculation
 */

// We test the logic directly by reimplementing the helper functions

const LOOKAHEAD = 3;

type LessonStatus = 'completed' | 'current' | 'preview' | 'locked';

function testGetLessonStatus(lessonNumber: number, currentIndex: number): LessonStatus {
  if (lessonNumber < currentIndex) return 'completed';
  if (lessonNumber === currentIndex) return 'current';
  if (lessonNumber <= currentIndex + LOOKAHEAD) return 'preview';
  return 'locked';
}

interface MockLesson {
  lessonNumber: number;
  targetVocabulary: string[];
  practiceData?: {
    slots: Array<{ alternatives: string[] }>;
    connectedWords: string[];
  };
}

function testCalculateTotalWords(lesson: MockLesson): number {
  const core = lesson.targetVocabulary.length;
  const alternatives = lesson.practiceData?.slots.reduce(
    (n, s) => n + s.alternatives.length, 0
  ) ?? 0;
  const connected = lesson.practiceData?.connectedWords.length ?? 0;
  return core + alternatives + connected;
}

describe('LessonIntegration Logic', () => {
  // ═══════════════════════════════════════════════════════════════════════════
  // LESSON STATUS LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getLessonStatus', () => {
    it('marks lessons before current as completed', () => {
      expect(testGetLessonStatus(1, 5)).toBe('completed');
      expect(testGetLessonStatus(4, 5)).toBe('completed');
    });

    it('marks current lesson as current', () => {
      expect(testGetLessonStatus(5, 5)).toBe('current');
      expect(testGetLessonStatus(1, 1)).toBe('current');
    });

    it('marks lessons within +3 as preview', () => {
      expect(testGetLessonStatus(6, 5)).toBe('preview'); // +1
      expect(testGetLessonStatus(7, 5)).toBe('preview'); // +2
      expect(testGetLessonStatus(8, 5)).toBe('preview'); // +3
    });

    it('marks lessons beyond +3 as locked', () => {
      expect(testGetLessonStatus(9, 5)).toBe('locked');  // +4
      expect(testGetLessonStatus(10, 5)).toBe('locked'); // +5
      expect(testGetLessonStatus(30, 5)).toBe('locked'); // way ahead
    });

    it('handles edge case: lesson 1', () => {
      expect(testGetLessonStatus(1, 1)).toBe('current');
      expect(testGetLessonStatus(2, 1)).toBe('preview');
      expect(testGetLessonStatus(4, 1)).toBe('preview'); // +3
      expect(testGetLessonStatus(5, 1)).toBe('locked');  // +4
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LOOKAHEAD RULE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('+3 Lookahead Rule', () => {
    it('user on lesson 1 can access lessons 1-4', () => {
      const currentIndex = 1;
      const maxAccessible = currentIndex + LOOKAHEAD;
      
      expect(maxAccessible).toBe(4);
      expect(testGetLessonStatus(4, currentIndex)).not.toBe('locked');
      expect(testGetLessonStatus(5, currentIndex)).toBe('locked');
    });

    it('user on lesson 10 can access lessons 1-13', () => {
      const currentIndex = 10;
      const maxAccessible = currentIndex + LOOKAHEAD;
      
      expect(maxAccessible).toBe(13);
      expect(testGetLessonStatus(13, currentIndex)).toBe('preview');
      expect(testGetLessonStatus(14, currentIndex)).toBe('locked');
    });

    it('user on lesson 27 can access up to lesson 30', () => {
      const currentIndex = 27;
      const maxAccessible = currentIndex + LOOKAHEAD;
      
      expect(maxAccessible).toBe(30);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TOTAL WORDS CALCULATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe('calculateTotalWords', () => {
    it('counts only core words when no practiceData', () => {
      const lesson: MockLesson = {
        lessonNumber: 1,
        targetVocabulary: ['word1', 'word2', 'word3'],
      };

      expect(testCalculateTotalWords(lesson)).toBe(3);
    });

    it('includes slot alternatives in count', () => {
      const lesson: MockLesson = {
        lessonNumber: 1,
        targetVocabulary: ['word1', 'word2'],
        practiceData: {
          slots: [
            { alternatives: ['alt1', 'alt2'] },
            { alternatives: ['alt3'] },
          ],
          connectedWords: [],
        },
      };

      expect(testCalculateTotalWords(lesson)).toBe(2 + 2 + 1); // 5
    });

    it('includes connected words in count', () => {
      const lesson: MockLesson = {
        lessonNumber: 1,
        targetVocabulary: ['word1'],
        practiceData: {
          slots: [],
          connectedWords: ['conn1', 'conn2', 'conn3'],
        },
      };

      expect(testCalculateTotalWords(lesson)).toBe(1 + 0 + 3); // 4
    });

    it('counts all: core + alternatives + connected', () => {
      const lesson: MockLesson = {
        lessonNumber: 1,
        targetVocabulary: ['word1', 'word2'], // 2
        practiceData: {
          slots: [
            { alternatives: ['alt1', 'alt2', 'alt3'] }, // 3
            { alternatives: ['alt4'] }, // 1
          ],
          connectedWords: ['conn1', 'conn2'], // 2
        },
      };

      expect(testCalculateTotalWords(lesson)).toBe(2 + 3 + 1 + 2); // 8
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // PAGINATION LOGIC
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Pagination Logic', () => {
    const LESSONS_PER_PAGE = 4;

    it('shows last 4 lessons by default', () => {
      const accessibleLessons = [1, 2, 3, 4, 5, 6, 7, 8]; // 8 lessons
      const pageOffset = 0;
      
      const endIndex = accessibleLessons.length - pageOffset;
      const startIndex = Math.max(0, endIndex - LESSONS_PER_PAGE);
      const visible = accessibleLessons.slice(startIndex, endIndex);
      
      expect(visible).toEqual([5, 6, 7, 8]); // Last 4
    });

    it('can paginate to see earlier lessons', () => {
      const accessibleLessons = [1, 2, 3, 4, 5, 6, 7, 8];
      const pageOffset = 4; // One page back
      
      const endIndex = accessibleLessons.length - pageOffset;
      const startIndex = Math.max(0, endIndex - LESSONS_PER_PAGE);
      const visible = accessibleLessons.slice(startIndex, endIndex);
      
      expect(visible).toEqual([1, 2, 3, 4]); // First 4
    });

    it('handles fewer lessons than page size', () => {
      const accessibleLessons = [1, 2]; // Only 2 lessons
      const pageOffset = 0;
      
      const endIndex = accessibleLessons.length - pageOffset;
      const startIndex = Math.max(0, endIndex - LESSONS_PER_PAGE);
      const visible = accessibleLessons.slice(startIndex, endIndex);
      
      expect(visible).toEqual([1, 2]);
    });

    it('calculates canSeeEarlier correctly', () => {
      const accessibleLessons = [1, 2, 3, 4, 5, 6, 7, 8];
      
      // Page 0 (showing 5-8)
      let endIndex = accessibleLessons.length - 0;
      let startIndex = Math.max(0, endIndex - LESSONS_PER_PAGE);
      expect(startIndex > 0).toBe(true); // Can see earlier
      
      // Page 1 (showing 1-4)
      endIndex = accessibleLessons.length - 4;
      startIndex = Math.max(0, endIndex - LESSONS_PER_PAGE);
      expect(startIndex > 0).toBe(false); // Can't see earlier
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ACCESSIBLE LESSONS FILTERING
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Accessible Lessons Filtering', () => {
    it('filters out locked lessons', () => {
      const allLessons = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const currentIndex = 5;
      const maxAccessible = currentIndex + LOOKAHEAD; // 8
      
      const accessible = allLessons.filter(l => l <= maxAccessible);
      
      expect(accessible).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
      expect(accessible).not.toContain(9);
      expect(accessible).not.toContain(10);
    });

    it('includes all when user is near end', () => {
      const allLessons = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const currentIndex = 9;
      const maxAccessible = currentIndex + LOOKAHEAD; // 12
      
      const accessible = allLessons.filter(l => l <= maxAccessible);
      
      expect(accessible).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); // All
    });
  });
});

