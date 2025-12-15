/**
 * AI Tutor Integration Tests
 * 
 * Tests the full flow from lesson generation → mapping → tracking.
 */

import { mapTutorLessonToLessonData } from '../lesson-mapper';
import type { TutorLesson } from '../types';
import type { LessonBlock } from '../../../types/lesson';

// ═══════════════════════════════════════════════════════════════════════════
// FIXTURES: Realistic AI Tutor Lesson
// ═══════════════════════════════════════════════════════════════════════════

const REALISTIC_TUTOR_LESSON: TutorLesson = {
  id: 'tutor_abc123',
  version: 1,
  input: {
    focusWords: ['学习', '中文', '很'],
    userLessonPosition: 5,
    hskLevel: 1,
  },
  reading: {
    id: 'reading_abc',
    chinese: '我每天学习中文。中文很有意思。我很喜欢学习。',
    pinyin: 'Wǒ měitiān xuéxí zhōngwén. Zhōngwén hěn yǒuyìsi. Wǒ hěn xǐhuan xuéxí.',
    english: 'I study Chinese every day. Chinese is very interesting. I really like studying.',
    sentences: [
      { id: 's1', chinese: '我每天学习中文', pinyin: 'Wǒ měitiān xuéxí zhōngwén', english: 'I study Chinese every day' },
      { id: 's2', chinese: '中文很有意思', pinyin: 'Zhōngwén hěn yǒuyìsi', english: 'Chinese is very interesting' },
      { id: 's3', chinese: '我很喜欢学习', pinyin: 'Wǒ hěn xǐhuan xuéxí', english: 'I really like studying' },
    ],
  },
  exercises: [
    // Multiple choice
    {
      id: 'ex1',
      type: 'multiple_choice',
      question: { chinese: '"学习"是什么意思？', pinyin: '"Xuéxí" shì shénme yìsi?', english: 'What does "学习" mean?' },
      options: [
        { id: 'opt1', chinese: 'to study', pinyin: '' },
        { id: 'opt2', chinese: 'to eat', pinyin: '' },
        { id: 'opt3', chinese: 'to sleep', pinyin: '' },
        { id: 'opt4', chinese: 'to walk', pinyin: '' },
      ],
      correctOptionId: 'opt1',
    },
    // Drag sentence
    {
      id: 'ex2',
      type: 'drag_sentence',
      targetSentence: { id: 'ts1', chinese: '我学习中文', pinyin: 'wǒ xuéxí zhōngwén', english: 'I study Chinese' },
      shuffledWords: [
        { id: 'w1', chinese: '中文', pinyin: 'zhōngwén', correctPosition: 2 },
        { id: 'w2', chinese: '学习', pinyin: 'xuéxí', correctPosition: 1 },
        { id: 'w3', chinese: '我', pinyin: 'wǒ', correctPosition: 0 },
      ],
    },
    // Read comp
    {
      id: 'ex3',
      type: 'read_comp',
      passage: { id: 'p1', chinese: '小明很喜欢学习中文。', pinyin: 'Xiǎomíng hěn xǐhuan xuéxí zhōngwén.', english: 'Xiaoming really likes studying Chinese.' },
      question: { id: 'q1', chinese: '小明喜欢什么？', pinyin: 'Xiǎomíng xǐhuan shénme?', english: 'What does Xiaoming like?' },
      options: [
        { id: 'opt1', chinese: '学习中文', pinyin: 'xuéxí zhōngwén' },
        { id: 'opt2', chinese: '看电视', pinyin: 'kàn diànshì' },
        { id: 'opt3', chinese: '吃饭', pinyin: 'chīfàn' },
      ],
      correctOptionId: 'opt1',
    },
  ],
  metadata: {
    generatedAt: '2024-01-15T10:00:00Z',
    totalCost: 0.015,
    attempts: { reading: 1, practice: 2, grammarCheck: 1 },
    model: 'qwen-32b',
    fallbackUsed: false,
    warnings: [],
    durationMs: 8500,
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// TESTS: Full Flow
// ═══════════════════════════════════════════════════════════════════════════

describe('AI Tutor Integration: Full Flow', () => {
  describe('Lesson Mapping', () => {
    it('maps a realistic tutor lesson to LessonData', () => {
      const focusWords = ['学习', '中文', '很'];
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, focusWords);

      // Basic structure
      expect(lessonData.id).toContain('tutor');
      expect(lessonData.blocks.length).toBeGreaterThan(0);

      // Block count: hero + reading + 3 exercises + summary = 6
      expect(lessonData.blocks.length).toBe(6);
    });

    it('preserves exercise order from AI response', () => {
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);

      // After hero (0) and reading (1), exercises should be in order
      const practiceBlocks = lessonData.blocks.slice(2, 5);
      
      expect(practiceBlocks[0].type).toBe('quiz');       // multiple_choice → quiz
      expect(practiceBlocks[1].type).toBe('scramble');   // drag_sentence → scramble
      expect(practiceBlocks[2].type).toBe('quiz');       // read_comp → quiz
    });

    it('reading block has sentences for ruby text', () => {
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
      
      const readingBlock = lessonData.blocks[1] as any;
      expect(readingBlock.type).toBe('reading');
      expect(readingBlock.segmentedContent).toBeDefined();
      expect(readingBlock.segmentedContent.length).toBe(3);
    });
  });

  describe('Block Trackability', () => {
    // These tests verify which blocks should be tracked by the Smart Layer
    
    const TRACKABLE_TYPES = ['quiz', 'scramble', 'fill_blank', 'translation', 'match', 'intruder'];
    const NON_TRACKABLE_TYPES = ['hero', 'reading', 'summary', 'listening', 'speaking'];

    it('practice blocks are trackable', () => {
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
      
      const practiceBlocks = lessonData.blocks.filter(b => 
        TRACKABLE_TYPES.includes(b.type)
      );
      
      // Should have 3 practice blocks (quiz, scramble, quiz)
      expect(practiceBlocks.length).toBe(3);
    });

    it('non-practice blocks are not trackable', () => {
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
      
      const nonTrackable = lessonData.blocks.filter(b =>
        NON_TRACKABLE_TYPES.includes(b.type)
      );
      
      // hero, reading, summary
      expect(nonTrackable.length).toBe(3);
    });
  });

  describe('Exercise Answer Extraction', () => {
    it('quiz block has correct answer extracted', () => {
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
      
      // First quiz block (multiple_choice)
      const quizBlock = lessonData.blocks.find(b => b.type === 'quiz') as any;
      
      expect(quizBlock.correctAnswer).toBe('to study');
      expect(quizBlock.options).toContain('to study');
    });

    it('scramble block has correct order computed', () => {
      const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
      
      const scrambleBlock = lessonData.blocks.find(b => b.type === 'scramble') as any;
      
      // Correct order: 我(0), 学习(1), 中文(2)
      expect(scrambleBlock.correctOrder).toEqual(['我', '学习', '中文']);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// TESTS: Edge Cases
// ═══════════════════════════════════════════════════════════════════════════

describe('AI Tutor Integration: Edge Cases', () => {
  it('handles lesson with no exercises gracefully', () => {
    const lessonWithNoExercises: TutorLesson = {
      ...REALISTIC_TUTOR_LESSON,
      exercises: [],
    };

    const lessonData = mapTutorLessonToLessonData(lessonWithNoExercises, ['学习']);
    
    // Should still have hero, reading, summary
    expect(lessonData.blocks.length).toBe(3);
    expect(lessonData.blocks[0].type).toBe('hero');
    expect(lessonData.blocks[1].type).toBe('reading');
    expect(lessonData.blocks[2].type).toBe('summary');
  });

  it('handles lesson with single sentence reading', () => {
    const singleSentenceLesson: TutorLesson = {
      ...REALISTIC_TUTOR_LESSON,
      reading: {
        id: 'r1',
        chinese: '你好',
        pinyin: 'Nǐ hǎo',
        english: 'Hello',
        sentences: [
          { id: 's1', chinese: '你好', pinyin: 'Nǐ hǎo', english: 'Hello' },
        ],
      },
    };

    const lessonData = mapTutorLessonToLessonData(singleSentenceLesson, ['你好']);
    
    const readingBlock = lessonData.blocks[1] as any;
    expect(readingBlock.segmentedContent.length).toBe(1);
  });

  it('summary includes focus words for XP display', () => {
    const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习', '中文']);
    
    const summaryBlock = lessonData.blocks[lessonData.blocks.length - 1] as any;
    
    expect(summaryBlock.type).toBe('summary');
    expect(summaryBlock.xpEarned).toBeGreaterThan(0);
    expect(summaryBlock.repairedWords.length).toBeGreaterThan(0);
    expect(summaryBlock.repairedWords[0].hanzi).toBe('学习');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// TESTS: Metadata Preservation
// ═══════════════════════════════════════════════════════════════════════════

describe('AI Tutor Integration: Metadata', () => {
  it('lesson ID includes tutor prefix for identification', () => {
    const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
    
    expect(lessonData.id.startsWith('tutor_')).toBe(true);
  });

  it('lesson title indicates AI generation', () => {
    const lessonData = mapTutorLessonToLessonData(REALISTIC_TUTOR_LESSON, ['学习']);
    
    expect(lessonData.title.toLowerCase()).toContain('ai');
  });
});

