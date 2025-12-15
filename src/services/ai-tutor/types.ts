/**
 * AI Tutor Types
 * 
 * Types for AI-generated tutor lessons.
 */

// ═══════════════════════════════════════════════════════════════════
// READING CONTENT
// ═══════════════════════════════════════════════════════════════════

export interface ReadingSentence {
  id: string;
  chinese: string;
  pinyin: string;
  english: string;
}

export interface ReadingContent {
  id: string;
  chinese: string;
  pinyin: string;
  english: string;
  sentences: ReadingSentence[];
}

// ═══════════════════════════════════════════════════════════════════
// EXERCISES
// ═══════════════════════════════════════════════════════════════════

export interface ExerciseOption {
  id: string;
  chinese: string;
  pinyin: string;
  english?: string;
}

export interface MultipleChoiceExercise {
  id: string;
  type: 'multiple_choice';
  question: { chinese: string; pinyin: string; english: string };
  options: ExerciseOption[];
  correctOptionId: string;
}

export interface DragSentenceExercise {
  id: string;
  type: 'drag_sentence';
  targetSentence: { id: string; chinese: string; pinyin: string; english: string };
  shuffledWords: { id: string; chinese: string; pinyin: string; correctPosition: number }[];
}

export interface SpotErrorExercise {
  id: string;
  type: 'spot_error';
  sentence: { id: string; chinese: string; pinyin: string; english: string };
  errorWordId: string;
  correction: { wrong: string; correct: string; explanation: string };
  words: { id: string; chinese: string; isError: boolean }[];
}

export interface BuildSentenceExercise {
  id: string;
  type: 'build_sentence';
  prompt: { english: string; hint?: string };
  expectedAnswer: { id: string; chinese: string; pinyin: string };
  acceptableVariations: string[];
  availableWords: { id: string; chinese: string; pinyin: string }[];
}

export interface ReadCompExercise {
  id: string;
  type: 'read_comp';
  passage: { id: string; chinese: string; pinyin: string; english: string };
  question: { id: string; chinese: string; pinyin: string; english: string };
  options: ExerciseOption[];
  correctOptionId: string;
}

export type TutorExercise = 
  | MultipleChoiceExercise 
  | DragSentenceExercise 
  | SpotErrorExercise 
  | BuildSentenceExercise 
  | ReadCompExercise;

// ═══════════════════════════════════════════════════════════════════
// TUTOR LESSON
// ═══════════════════════════════════════════════════════════════════

export interface TutorLessonInput {
  focusWords: string[];
  userLessonPosition: number;
  hskLevel: number;
  userId?: string;
}

export interface GenerationMetadata {
  generatedAt: string;
  totalCost: number;
  attempts: {
    reading: number;
    practice: number;
    grammarCheck: number;
  };
  model: string;
  fallbackUsed: boolean;
  warnings: string[];
  durationMs: number;
  qualityMetrics?: {
    preFilterScore: number;
    preFilterPassed: boolean;
    grammarPassRate: number;
    readingValidOnAttempt: number;
    practiceValidOnAttempt: number;
  };
}

export interface TutorLesson {
  id: string;
  version: number;
  input: TutorLessonInput;
  reading: ReadingContent;
  exercises: TutorExercise[];
  metadata: GenerationMetadata;
}

// ═══════════════════════════════════════════════════════════════════
// API RESPONSE
// ═══════════════════════════════════════════════════════════════════

export interface GenerateLessonResponse {
  success: boolean;
  lesson?: TutorLesson;
  error?: string;
  message?: string;
}

// ═══════════════════════════════════════════════════════════════════
// WEAK WORDS SUGGESTION
// ═══════════════════════════════════════════════════════════════════

export interface WeakWordsSuggestion {
  focusWords: string[];
  reason: string;
  topicHint?: string;
}

