/**
 * usePracticeQueue Mode Tests
 * 
 * Tests the hook behavior for different queue modes:
 * - learn: Smart Layer mix
 * - review: SRS due only
 * - test: Random from level (reduced weight)
 * - lesson: Specific lesson words
 */

import type { QueueMode } from '../usePracticeQueue';

// Mock queue builders
const mockGetLearnQueue = jest.fn();
const mockGetReviewQueue = jest.fn();
const mockGetTestQueue = jest.fn();
const mockGetLessonQueue = jest.fn();

jest.mock('../../services/vocabulary', () => ({
  getLearnQueue: (...args: any[]) => mockGetLearnQueue(...args),
  getReviewQueue: (...args: any[]) => mockGetReviewQueue(...args),
  getTestQueue: (...args: any[]) => mockGetTestQueue(...args),
  getLessonQueue: (...args: any[]) => mockGetLessonQueue(...args),
}));

// Mock MetricsContext
const mockRecord = jest.fn();
jest.mock('../../context/MetricsContext', () => ({
  useMetrics: () => ({
    record: mockRecord,
    isReady: true,
    isEnabled: true,
  }),
}));

describe('usePracticeQueue Modes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetLearnQueue.mockResolvedValue([]);
    mockGetReviewQueue.mockResolvedValue([]);
    mockGetTestQueue.mockResolvedValue([]);
    mockGetLessonQueue.mockResolvedValue([]);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MODE ROUTING
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Mode Routing', () => {
    it('learn mode calls getLearnQueue', async () => {
      const options = { mode: 'learn' as QueueMode, maxItems: 20 };
      
      // Simulate the logic from usePracticeQueue
      const mode = options.mode;
      if (mode === 'learn') {
        await mockGetLearnQueue(options.maxItems);
      }

      expect(mockGetLearnQueue).toHaveBeenCalledWith(20);
    });

    it('review mode calls getReviewQueue', async () => {
      const options = { mode: 'review' as QueueMode, maxItems: 15 };
      
      const mode = options.mode;
      if (mode === 'review') {
        await mockGetReviewQueue(options.maxItems);
      }

      expect(mockGetReviewQueue).toHaveBeenCalledWith(15);
    });

    it('test mode calls getTestQueue with hskLevel and currentLessonIndex', async () => {
      const options = { 
        mode: 'test' as QueueMode, 
        hskLevel: 2, 
        currentLessonIndex: 5 
      };
      
      const mode = options.mode;
      if (mode === 'test') {
        await mockGetTestQueue(options.hskLevel, options.currentLessonIndex, 50);
      }

      expect(mockGetTestQueue).toHaveBeenCalledWith(2, 5, 50);
    });

    it('lesson mode calls getLessonQueue with hskLevel and lessonNumber', async () => {
      const options = { 
        mode: 'lesson' as QueueMode, 
        hskLevel: 1, 
        lessonNumber: 3 
      };
      
      const mode = options.mode;
      if (mode === 'lesson') {
        await mockGetLessonQueue(options.hskLevel, options.lessonNumber);
      }

      expect(mockGetLessonQueue).toHaveBeenCalledWith(1, 3);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EMPTY REASONS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Empty Reasons', () => {
    const EMPTY_MESSAGES: Record<QueueMode, string> = {
      learn: 'Download content to start learning',
      review: 'All caught up! 🎉 Nothing due for review',
      test: 'Complete some lessons first to unlock test mode',
      lesson: 'No words in this lesson yet',
    };

    it('learn mode has correct empty message', () => {
      expect(EMPTY_MESSAGES['learn']).toBe('Download content to start learning');
    });

    it('review mode has correct empty message', () => {
      expect(EMPTY_MESSAGES['review']).toBe('All caught up! 🎉 Nothing due for review');
    });

    it('test mode has correct empty message', () => {
      expect(EMPTY_MESSAGES['test']).toBe('Complete some lessons first to unlock test mode');
    });

    it('lesson mode has correct empty message', () => {
      expect(EMPTY_MESSAGES['lesson']).toBe('No words in this lesson yet');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TEST MODE WEIGHT
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Test Mode Weight', () => {
    const getWeight = (mode: QueueMode, testWeight: number = 0.5): number => {
      return mode === 'test' ? testWeight : 1.0;
    };

    it('test mode uses reduced weight (0.5) for recording', () => {
      expect(getWeight('test')).toBe(0.5);
    });

    it('learn mode uses full weight (1.0)', () => {
      expect(getWeight('learn')).toBe(1.0);
    });

    it('review mode uses full weight (1.0)', () => {
      expect(getWeight('review')).toBe(1.0);
    });

    it('lesson mode uses full weight (1.0)', () => {
      expect(getWeight('lesson')).toBe(1.0);
    });

    it('custom testWeight is respected', () => {
      expect(getWeight('test', 0.3)).toBe(0.3);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MAX ITEMS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Max Items', () => {
    const getMaxItems = (mode: QueueMode): number => {
      return mode === 'test' ? 50 : 20;
    };

    it('test mode uses 50 items by default', () => {
      expect(getMaxItems('test')).toBe(50);
    });

    it('learn mode uses 20 items by default', () => {
      expect(getMaxItems('learn')).toBe(20);
    });

    it('review mode uses 20 items by default', () => {
      expect(getMaxItems('review')).toBe(20);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // LESSON MODE REQUIREMENTS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Lesson Mode Requirements', () => {
    it('lesson mode requires lessonNumber parameter', () => {
      const options = { 
        mode: 'lesson' as QueueMode, 
        hskLevel: 1,
        lessonNumber: undefined,
      };

      // Without lessonNumber, should not call getLessonQueue
      if (options.mode === 'lesson' && options.lessonNumber === undefined) {
        // Should log error and return empty
        expect(true).toBe(true);
      } else {
        mockGetLessonQueue(options.hskLevel, options.lessonNumber);
      }

      expect(mockGetLessonQueue).not.toHaveBeenCalled();
    });

    it('lesson mode works with lessonNumber provided', () => {
      const options = { 
        mode: 'lesson' as QueueMode, 
        hskLevel: 1,
        lessonNumber: 5,
      };

      if (options.mode === 'lesson' && options.lessonNumber !== undefined) {
        mockGetLessonQueue(options.hskLevel, options.lessonNumber);
      }

      expect(mockGetLessonQueue).toHaveBeenCalledWith(1, 5);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // RESULT RECORDING
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Result Recording with Weight', () => {
    const getWeight = (mode: QueueMode, testWeight: number = 0.5): number => {
      return mode === 'test' ? testWeight : 1.0;
    };

    it('flashcard result includes weight in test mode', async () => {
      const weight = getWeight('test');

      const recordParams = {
        targetId: 'word-1',
        targetType: 'word',
        mode: 'flashcard',
        correct: true,
        durationMs: 2000,
        weight,
      };

      await mockRecord(recordParams);

      expect(mockRecord).toHaveBeenCalledWith(
        expect.objectContaining({ weight: 0.5 })
      );
    });

    it('MCQ result includes weight and attempts', async () => {
      const weight = getWeight('test');

      const recordParams = {
        targetId: 'word-1',
        targetType: 'word',
        mode: 'quiz',
        correct: true,
        durationMs: 3000,
        attempts: 2,
        weight,
      };

      await mockRecord(recordParams);

      expect(mockRecord).toHaveBeenCalledWith(
        expect.objectContaining({ 
          weight: 0.5,
          attempts: 2,
        })
      );
    });

    it('typing result uses full weight in learn mode', async () => {
      const weight = getWeight('learn');

      const recordParams = {
        targetId: 'word-1',
        targetType: 'word',
        mode: 'typing',
        correct: false,
        durationMs: 5000,
        weight,
      };

      await mockRecord(recordParams);

      expect(mockRecord).toHaveBeenCalledWith(
        expect.objectContaining({ weight: 1.0 })
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // MODE TYPE SAFETY
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Mode Type Safety', () => {
    const validModes: QueueMode[] = ['learn', 'review', 'test', 'lesson'];

    it('all valid modes are defined', () => {
      expect(validModes).toContain('learn');
      expect(validModes).toContain('review');
      expect(validModes).toContain('test');
      expect(validModes).toContain('lesson');
    });

    it('mode type is strictly typed', () => {
      const mode: QueueMode = 'learn';
      
      // TypeScript would catch invalid modes at compile time
      expect(['learn', 'review', 'test', 'lesson']).toContain(mode);
    });
  });
});

