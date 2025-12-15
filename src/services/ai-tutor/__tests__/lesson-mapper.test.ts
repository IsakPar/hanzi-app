/**
 * AI Tutor Lesson Mapper Tests
 * 
 * Tests the mapping from TutorLesson → LessonData for the LessonRenderer.
 */

import { mapTutorLessonToLessonData } from '../lesson-mapper';
import type { TutorLesson, MultipleChoiceExercise, DragSentenceExercise, SpotErrorExercise } from '../types';

// ═══════════════════════════════════════════════════════════════════════════
// FIXTURES
// ═══════════════════════════════════════════════════════════════════════════

function createMinimalTutorLesson(overrides?: Partial<TutorLesson>): TutorLesson {
  return {
    id: 'tutor_123',
    version: 1,
    input: {
      focusWords: ['你好', '学习'],
      userLessonPosition: 5,
      hskLevel: 1,
    },
    reading: {
      id: 'reading_1',
      chinese: '你好，我在学习中文。',
      pinyin: 'Nǐ hǎo, wǒ zài xuéxí zhōngwén.',
      english: 'Hello, I am learning Chinese.',
      sentences: [
        { id: 's1', chinese: '你好', pinyin: 'Nǐ hǎo', english: 'Hello' },
        { id: 's2', chinese: '我在学习中文', pinyin: 'wǒ zài xuéxí zhōngwén', english: 'I am learning Chinese' },
      ],
    },
    exercises: [],
    metadata: {
      generatedAt: new Date().toISOString(),
      totalCost: 0.01,
      attempts: { reading: 1, practice: 1, grammarCheck: 1 },
      model: 'qwen-32b',
      fallbackUsed: false,
      warnings: [],
      durationMs: 5000,
    },
    ...overrides,
  };
}

function createMultipleChoiceExercise(): MultipleChoiceExercise {
  return {
    id: 'mc_1',
    type: 'multiple_choice',
    question: { chinese: '这是什么意思？', pinyin: 'Zhè shì shénme yìsi?', english: 'What does this mean?' },
    options: [
      { id: 'opt1', chinese: '你好', pinyin: 'nǐ hǎo' },
      { id: 'opt2', chinese: '再见', pinyin: 'zàijiàn' },
      { id: 'opt3', chinese: '谢谢', pinyin: 'xièxie' },
    ],
    correctOptionId: 'opt1',
  };
}

function createDragSentenceExercise(): DragSentenceExercise {
  return {
    id: 'drag_1',
    type: 'drag_sentence',
    targetSentence: { id: 'ts1', chinese: '我学习中文', pinyin: 'wǒ xuéxí zhōngwén', english: 'I study Chinese' },
    shuffledWords: [
      { id: 'w1', chinese: '中文', pinyin: 'zhōngwén', correctPosition: 2 },
      { id: 'w2', chinese: '我', pinyin: 'wǒ', correctPosition: 0 },
      { id: 'w3', chinese: '学习', pinyin: 'xuéxí', correctPosition: 1 },
    ],
  };
}

function createSpotErrorExercise(): SpotErrorExercise {
  return {
    id: 'spot_1',
    type: 'spot_error',
    sentence: { id: 'se1', chinese: '我是学生', pinyin: 'wǒ shì xuésheng', english: 'I am a student' },
    errorWordId: 'w2',
    correction: { wrong: '是', correct: '不是', explanation: 'The sentence should be negative' },
    words: [
      { id: 'w1', chinese: '我', isError: false },
      { id: 'w2', chinese: '是', isError: true },
      { id: 'w3', chinese: '学生', isError: false },
    ],
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// TESTS: Basic Mapping
// ═══════════════════════════════════════════════════════════════════════════

describe('mapTutorLessonToLessonData', () => {
  describe('basic structure', () => {
    it('creates a LessonData with correct ID prefix', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好', '学习']);
      
      expect(result.id).toBe('tutor_tutor_123');
      expect(result.title).toContain('AI Lesson');
    });

    it('includes hero block as first block', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好', '学习']);
      
      expect(result.blocks[0].type).toBe('hero');
      expect((result.blocks[0] as any).title).toBe('AI Tutor Lesson');
    });

    it('includes reading block after hero', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      expect(result.blocks[1].type).toBe('reading');
      expect((result.blocks[1] as any).content).toBe('你好，我在学习中文。');
    });

    it('includes summary block as last block', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      const lastBlock = result.blocks[result.blocks.length - 1];
      expect(lastBlock.type).toBe('summary');
    });

    it('displays focus words in hero subtitle', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好', '学习', '中文', '早上']);
      
      const heroBlock = result.blocks[0] as any;
      expect(heroBlock.subtitle).toContain('你好');
      expect(heroBlock.subtitle).toContain('学习');
      expect(heroBlock.subtitle).toContain('中文');
      expect(heroBlock.subtitle).toContain('...');  // Truncated at 3
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TESTS: Exercise Mapping
  // ═══════════════════════════════════════════════════════════════════════════

  describe('exercise mapping', () => {
    it('maps multiple_choice to quiz block', () => {
      const tutorLesson = createMinimalTutorLesson({
        exercises: [createMultipleChoiceExercise()],
      });
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      // Find quiz block (after hero and reading)
      const quizBlock = result.blocks.find(b => b.type === 'quiz');
      expect(quizBlock).toBeDefined();
      expect((quizBlock as any).options).toHaveLength(3);
      expect((quizBlock as any).correctAnswer).toBe('你好');
    });

    it('maps drag_sentence to scramble block', () => {
      const tutorLesson = createMinimalTutorLesson({
        exercises: [createDragSentenceExercise()],
      });
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      const scrambleBlock = result.blocks.find(b => b.type === 'scramble');
      expect(scrambleBlock).toBeDefined();
      expect((scrambleBlock as any).english).toBe('I study Chinese');
      expect((scrambleBlock as any).segments).toHaveLength(3);
      // Correct order should be: 我, 学习, 中文
      expect((scrambleBlock as any).correctOrder).toEqual(['我', '学习', '中文']);
    });

    it('maps spot_error to intruder block', () => {
      const tutorLesson = createMinimalTutorLesson({
        exercises: [createSpotErrorExercise()],
      });
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      const intruderBlock = result.blocks.find(b => b.type === 'intruder');
      expect(intruderBlock).toBeDefined();
      expect((intruderBlock as any).segments).toHaveLength(3);
      expect((intruderBlock as any).segments[1].isIntruder).toBe(true);
    });

    it('maps multiple exercises in order', () => {
      const tutorLesson = createMinimalTutorLesson({
        exercises: [
          createMultipleChoiceExercise(),
          createDragSentenceExercise(),
          createSpotErrorExercise(),
        ],
      });
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      // Order: hero, reading, mc→quiz, drag→scramble, spot→intruder, summary
      expect(result.blocks[0].type).toBe('hero');
      expect(result.blocks[1].type).toBe('reading');
      expect(result.blocks[2].type).toBe('quiz');
      expect(result.blocks[3].type).toBe('scramble');
      expect(result.blocks[4].type).toBe('intruder');
      expect(result.blocks[5].type).toBe('summary');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // TESTS: Edge Cases
  // ═══════════════════════════════════════════════════════════════════════════

  describe('edge cases', () => {
    it('handles empty exercises array', () => {
      const tutorLesson = createMinimalTutorLesson({ exercises: [] });
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      // Should still have hero, reading, summary
      expect(result.blocks.length).toBe(3);
      expect(result.blocks[0].type).toBe('hero');
      expect(result.blocks[1].type).toBe('reading');
      expect(result.blocks[2].type).toBe('summary');
    });

    it('handles empty focusWordsDisplay', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, []);
      
      expect(result.title).toContain('AI Lesson');
      // Hero subtitle should still work
      expect((result.blocks[0] as any).subtitle).toBeDefined();
    });

    it('reading block includes segmented content', () => {
      const tutorLesson = createMinimalTutorLesson();
      const result = mapTutorLessonToLessonData(tutorLesson, ['你好']);
      
      const readingBlock = result.blocks[1] as any;
      expect(readingBlock.segmentedContent).toHaveLength(2);
      expect(readingBlock.segmentedContent[0].hanzi).toBe('你好');
      expect(readingBlock.segmentedContent[0].pinyin).toBe('Nǐ hǎo');
    });
  });
});

