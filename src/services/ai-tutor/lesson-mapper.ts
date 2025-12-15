/**
 * AI Tutor Lesson Mapper
 * 
 * Maps AI-generated tutor lessons to the app's LessonData format
 * so they can be rendered with the existing LessonRenderer.
 */

import type { TutorLesson, TutorExercise, ReadingContent } from './types';
import type { 
  LessonData, 
  LessonBlock,
  ReadingBlockContent,
  QuizBlockContent,
  ScrambleBlockContent,
  IntruderBlockContent,
  HeroBlockContent,
  SummaryBlockContent,
} from '../../types/lesson';

/**
 * Map a TutorLesson to LessonData for the LessonRenderer
 */
export function mapTutorLessonToLessonData(
  tutorLesson: TutorLesson,
  focusWordsDisplay: string[]
): LessonData {
  const blocks: LessonBlock[] = [];

  // 1. Hero block - introduction
  blocks.push(createHeroBlock(tutorLesson, focusWordsDisplay));

  // 2. Reading block - the generated passage
  blocks.push(createReadingBlock(tutorLesson.reading));

  // 3. Exercise blocks
  for (const exercise of tutorLesson.exercises) {
    const block = mapExerciseToBlock(exercise);
    if (block) {
      blocks.push(block);
    }
  }

  // 4. Summary block
  blocks.push(createSummaryBlock(tutorLesson));

  return {
    id: `tutor_${tutorLesson.id}`,
    title: `AI Lesson: ${focusWordsDisplay.slice(0, 2).join(', ')}`,
    blocks,
  };
}

/**
 * Create hero block for AI lesson
 */
function createHeroBlock(
  lesson: TutorLesson,
  focusWords: string[]
): HeroBlockContent {
  return {
    id: `hero_${lesson.id}`,
    type: 'hero',
    title: 'AI Tutor Lesson',
    subtitle: `Focus: ${focusWords.slice(0, 3).join(', ')}${focusWords.length > 3 ? '...' : ''}`,
    theme: 'bright_morning',
  };
}

/**
 * Create reading block from AI reading content
 */
function createReadingBlock(reading: ReadingContent): ReadingBlockContent {
  return {
    id: `reading_${reading.id}`,
    type: 'reading',
    title: 'Reading Practice',
    content: reading.chinese,
    segmentedContent: reading.sentences.map(s => ({
      hanzi: s.chinese,
      pinyin: s.pinyin,
    })),
  };
}

/**
 * Map a single exercise to a LessonBlock
 */
function mapExerciseToBlock(exercise: TutorExercise): LessonBlock | null {
  switch (exercise.type) {
    case 'multiple_choice':
      return {
        id: exercise.id,
        type: 'quiz',
        question: `${exercise.question.chinese}\n${exercise.question.english}`,
        options: exercise.options.map(o => o.chinese),
        correctAnswer: exercise.options.find(o => o.id === exercise.correctOptionId)?.chinese || '',
      } as QuizBlockContent;

    case 'drag_sentence':
      return {
        id: exercise.id,
        type: 'scramble',
        english: exercise.targetSentence.english,
        segments: exercise.shuffledWords.map(w => w.chinese),
        correctOrder: [...exercise.shuffledWords]
          .sort((a, b) => a.correctPosition - b.correctPosition)
          .map(w => w.chinese),
      } as ScrambleBlockContent;

    case 'spot_error':
      return {
        id: exercise.id,
        type: 'intruder',
        sentence: exercise.sentence.chinese,
        segments: exercise.words.map(w => ({
          text: w.chinese,
          isIntruder: w.isError,
        })),
        intruderIndex: exercise.words.findIndex(w => w.isError),
      } as IntruderBlockContent;

    case 'build_sentence':
      // Map to scramble with available words
      return {
        id: exercise.id,
        type: 'scramble',
        english: exercise.prompt.english,
        segments: exercise.availableWords.map(w => w.chinese),
        correctOrder: exercise.expectedAnswer.chinese.split(''),
      } as ScrambleBlockContent;

    case 'read_comp':
      // Reading comprehension as quiz with context
      return {
        id: exercise.id,
        type: 'quiz',
        question: `${exercise.passage.chinese}\n\n${exercise.question.chinese}`,
        options: exercise.options.map(o => o.chinese),
        correctAnswer: exercise.options.find(o => o.id === exercise.correctOptionId)?.chinese || '',
      } as QuizBlockContent;

    default:
      console.warn('[TutorMapper] Unknown exercise type:', (exercise as any).type);
      return null;
  }
}

/**
 * Create summary block
 */
function createSummaryBlock(lesson: TutorLesson): SummaryBlockContent {
  const focusWords = lesson.input.focusWords.slice(0, 5);
  
  return {
    id: `summary_${lesson.id}`,
    type: 'summary',
    xpEarned: 50, // Base XP for AI lesson
    repairedWords: focusWords.map(word => ({
      hanzi: word,
      pinyin: '', // We don't have pinyin here, but could look it up
    })),
  };
}

