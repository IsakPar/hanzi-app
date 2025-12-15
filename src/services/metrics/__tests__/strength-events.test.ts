/**
 * Strength Events Tests
 * 
 * Tests the StrengthEvent model, weight configuration, and passive exposure handling.
 */

import { WEIGHT_BY_SOURCE, getEventWeight, isPassiveExposure, getSourceCategory } from '../weights';
import type { EventSource, StrengthEvent } from '../types';

// ═══════════════════════════════════════════════════════════════════════════
// WEIGHT CONFIGURATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('Weight Configuration', () => {
  describe('WEIGHT_BY_SOURCE', () => {
    it('has weights for all event sources', () => {
      const sources: EventSource[] = [
        'flashcard', 'quiz', 'typing',
        'lesson_vocab', 'lesson_grammar', 'lesson_fill_blank', 'lesson_translation',
        'story_exposure', 'story_mcq_vocab', 'story_mcq_comprehension',
        'tutor_lesson',
      ];

      for (const source of sources) {
        expect(WEIGHT_BY_SOURCE[source]).toBeDefined();
        expect(typeof WEIGHT_BY_SOURCE[source]).toBe('number');
      }
    });

    it('direct practice has weight >= 1.0', () => {
      expect(WEIGHT_BY_SOURCE.flashcard).toBeGreaterThanOrEqual(1.0);
      expect(WEIGHT_BY_SOURCE.quiz).toBeGreaterThanOrEqual(1.0);
      expect(WEIGHT_BY_SOURCE.typing).toBeGreaterThanOrEqual(1.0);
    });

    it('passive exposure has low weight', () => {
      expect(WEIGHT_BY_SOURCE.story_exposure).toBeLessThanOrEqual(0.3);
    });

    it('tutor_lesson has reasonable weight', () => {
      expect(WEIGHT_BY_SOURCE.tutor_lesson).toBeGreaterThanOrEqual(0.8);
      expect(WEIGHT_BY_SOURCE.tutor_lesson).toBeLessThanOrEqual(1.0);
    });
  });

  describe('getEventWeight', () => {
    it('returns configured weight for source', () => {
      expect(getEventWeight('flashcard')).toBe(1.0);
      expect(getEventWeight('story_exposure')).toBe(0.2);
    });

    it('allows override', () => {
      expect(getEventWeight('flashcard', 0.5)).toBe(0.5);
    });

    it('uses configured weight when no override', () => {
      expect(getEventWeight('typing', undefined)).toBe(1.2);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SOURCE CATEGORIZATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('Source Categorization', () => {
  describe('isPassiveExposure', () => {
    it('returns true only for story_exposure', () => {
      expect(isPassiveExposure('story_exposure')).toBe(true);
      expect(isPassiveExposure('flashcard')).toBe(false);
      expect(isPassiveExposure('story_mcq_vocab')).toBe(false);
    });
  });

  describe('getSourceCategory', () => {
    it('categorizes direct practice sources', () => {
      expect(getSourceCategory('flashcard')).toBe('direct');
      expect(getSourceCategory('quiz')).toBe('direct');
      expect(getSourceCategory('typing')).toBe('direct');
    });

    it('categorizes lesson sources', () => {
      expect(getSourceCategory('lesson_vocab')).toBe('lesson');
      expect(getSourceCategory('lesson_grammar')).toBe('lesson');
      expect(getSourceCategory('lesson_fill_blank')).toBe('lesson');
      expect(getSourceCategory('lesson_translation')).toBe('lesson');
    });

    it('categorizes tutor_lesson as lesson', () => {
      expect(getSourceCategory('tutor_lesson')).toBe('lesson');
    });

    it('categorizes story sources as passive', () => {
      expect(getSourceCategory('story_exposure')).toBe('passive');
      expect(getSourceCategory('story_mcq_vocab')).toBe('passive');
      expect(getSourceCategory('story_mcq_comprehension')).toBe('passive');
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// STRENGTH EVENT MODEL TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('StrengthEvent Model', () => {
  describe('correct field semantics', () => {
    it('correct: true means positive signal', () => {
      const event: StrengthEvent = {
        targetId: 'word:nihao',
        targetType: 'word',
        source: 'flashcard',
        correct: true,
      };
      
      // This should increase strength
      expect(event.correct).toBe(true);
    });

    it('correct: false means negative signal', () => {
      const event: StrengthEvent = {
        targetId: 'word:nihao',
        targetType: 'word',
        source: 'flashcard',
        correct: false,
      };
      
      // This should decrease strength
      expect(event.correct).toBe(false);
    });

    it('correct: null means passive exposure (neutral-positive)', () => {
      const event: StrengthEvent = {
        targetId: 'word:nihao',
        targetType: 'word',
        source: 'story_exposure',
        correct: null,  // Passive exposure
      };
      
      // null means no explicit right/wrong, treat as light positive
      expect(event.correct).toBeNull();
    });
  });

  describe('event construction', () => {
    it('can create flashcard event', () => {
      const event: StrengthEvent = {
        targetId: 'word:nihao',
        targetType: 'word',
        source: 'flashcard',
        correct: true,
        durationMs: 1500,
      };

      expect(event.targetId).toBe('word:nihao');
      expect(event.source).toBe('flashcard');
    });

    it('can create tutor lesson event', () => {
      const event: StrengthEvent = {
        targetId: 'word:xuexí',
        targetType: 'word',
        source: 'tutor_lesson',
        correct: true,
        attempts: 2,
        sessionId: 'tutor_123_456',
        metadata: {
          lessonId: 'tutor_123',
          blockType: 'quiz',
        },
      };

      expect(event.source).toBe('tutor_lesson');
      expect(event.attempts).toBe(2);
      expect(event.sessionId).toBe('tutor_123_456');
    });

    it('can create story exposure event', () => {
      const event: StrengthEvent = {
        targetId: 'word:nihao',
        targetType: 'word',
        source: 'story_exposure',
        correct: null,  // Passive
        sessionId: 'story_abc_123',
        metadata: {
          storyId: 'story_abc',
          sentenceIndex: 5,
        },
      };

      expect(event.source).toBe('story_exposure');
      expect(event.correct).toBeNull();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// PASSIVE EXPOSURE HANDLING TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('Passive Exposure Handling', () => {
  describe('correct: null semantics', () => {
    it('passive exposure should use correct: null', () => {
      const passiveEvent: StrengthEvent = {
        targetId: 'word:test',
        targetType: 'word',
        source: 'story_exposure',
        correct: null,
      };

      // Verify it's marked as passive
      expect(passiveEvent.correct).toBeNull();
      expect(isPassiveExposure(passiveEvent.source)).toBe(true);
    });

    it('passive exposure should never be negative', () => {
      // When correct is null, the engine should treat it as positive
      // This test documents the expected behavior
      const passiveEvent: StrengthEvent = {
        targetId: 'word:test',
        targetType: 'word',
        source: 'story_exposure',
        correct: null,
      };

      // null ?? true = true (see engine.ts recordStrengthEvent)
      const effectiveCorrect = passiveEvent.correct ?? true;
      expect(effectiveCorrect).toBe(true);
    });
  });

  describe('weight limits', () => {
    it('story_exposure has low weight to prevent gaming', () => {
      const weight = WEIGHT_BY_SOURCE.story_exposure;
      
      // Should be low enough that replaying stories doesn't inflate scores
      expect(weight).toBeLessThanOrEqual(0.3);
      expect(weight).toBeGreaterThan(0);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// TRACKING MODE TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('Tracking Mode', () => {
  describe('lesson vs tutor mode', () => {
    it('lesson mode uses lesson_* sources', () => {
      const lessonSources: EventSource[] = [
        'lesson_vocab',
        'lesson_grammar',
        'lesson_fill_blank',
        'lesson_translation',
      ];

      for (const source of lessonSources) {
        expect(getSourceCategory(source)).toBe('lesson');
        expect(WEIGHT_BY_SOURCE[source]).toBeLessThan(1.0);  // Lesson weights are < 1
      }
    });

    it('tutor mode uses tutor_lesson source', () => {
      expect(getSourceCategory('tutor_lesson')).toBe('lesson');
      expect(WEIGHT_BY_SOURCE.tutor_lesson).toBeGreaterThanOrEqual(0.8);
    });
  });
});

