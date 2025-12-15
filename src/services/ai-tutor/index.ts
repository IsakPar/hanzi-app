/**
 * AI Tutor Service
 * 
 * Exports for AI-powered personalized lessons.
 */

// Types
export type {
  ReadingSentence,
  ReadingContent,
  ExerciseOption,
  MultipleChoiceExercise,
  DragSentenceExercise,
  SpotErrorExercise,
  BuildSentenceExercise,
  ReadCompExercise,
  TutorExercise,
  TutorLessonInput,
  GenerationMetadata,
  TutorLesson,
  GenerateLessonResponse,
  WeakWordsSuggestion,
} from './types';

// API
export {
  generateTutorLesson,
  checkHealth,
} from './api';

export type {
  GenerateLessonParams,
  HealthStatus,
} from './api';

// Lesson Mapper
export { mapTutorLessonToLessonData } from './lesson-mapper';

