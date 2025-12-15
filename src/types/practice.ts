/**
 * Practice Result Types
 * Discriminated unions for clean type narrowing
 */

/** Flashcard practice result */
export interface FlashcardResult {
  kind: 'flashcard';
  correct: boolean;
  durationMs: number;
}

/** MCQ/Quiz practice result */
export interface McqResult {
  kind: 'mcq';
  attempts: number;  // 1 = first try, 2 = second try, etc. 4+ = failed
  durationMs: number;
}

/** Typing practice result */
export interface TypingResult {
  kind: 'typing';
  correct: boolean;
  durationMs: number;
}

/** Union of all practice results */
export type PracticeResult = FlashcardResult | McqResult | TypingResult;

/** Word data for practice */
export interface PracticeWord {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  options?: string[];  // For MCQ mode
  sentence?: string;
  sentencePinyin?: string;
  sentenceMeaning?: string;
  audioUrl?: string;  // Word pronunciation audio
  sentenceAudioUrl?: string;  // Example sentence audio
}

