export type BlockType = 
  | 'hero' 
  | 'vocabulary' 
  | 'grammar' 
  | 'pattern'
  | 'listening' 
  | 'speaking' 
  | 'speech_practice_v2'  // Advanced speech with tone scoring
  | 'reading' 
  | 'match' 
  | 'fill_blank' 
  | 'translation' 
  | 'summary' 
  | 'scramble' 
  | 'intruder' 
  | 'quiz'
  // New independent block types
  | 'dialogue'
  | 'drag_sentence'
  | 'build_sentence'
  | 'explain'
  | 'tip';

export interface BaseBlock {
  id: string;
  type: BlockType;
}

// 1. Hero
export interface HeroBlockContent extends BaseBlock {
  type: 'hero';
  title: string;
  subtitle: string;
  imageUrl?: string;
  theme?: 'dark_mystery' | 'bright_morning' | 'calm_evening';
}

// 2. Vocabulary
export interface VocabularyItem {
  hanzi: string;
  pinyin: string;
  meaning: string;
  audioUrl?: string;
  highlight?: 'weak' | 'new' | 'mastered';
}

export interface VocabularyBlockContent extends BaseBlock {
  type: 'vocabulary';
  items: VocabularyItem[];
}

// 3. Grammar
export interface GrammarBlockContent extends BaseBlock {
  type: 'grammar';
  title: string;
  description: string;
  examples: {
    sentence: string; // Hanzi
    pinyin: string;
    translation: string;
  }[];
}

// Pattern Block (Grammar Pattern with template and examples)
export interface PatternBlockContent extends BaseBlock {
  type: 'pattern';
  content: {
    title: string;
    template: string;
    examples: {
      hanzi: string;
      pinyin: string;
      translation: string;
      audioUrl?: string;
    }[];
  };
}

// 4. Listening
export interface ListeningBlockContent extends BaseBlock {
  type: 'listening';
  audioUrl: string;
  options?: string[]; // If empty, it's "Player Only" mode
  correctOption?: string;
  mode: 'select_meaning' | 'select_hanzi' | 'player_only';
}

// 5. Speaking (Basic)
export interface SpeakingBlockContent extends BaseBlock {
  type: 'speaking';
  targetSentence: string;
  pinyin: string;
  translation: string;
  audioUrl?: string; // Reference audio
}

// 5b. Speech Practice V2 (Advanced with Tone Scoring)
export interface SpeechSegment {
  word: string;                        // "你"
  pinyin: string;                      // "nǐ"
  writtenTone: 0 | 1 | 2 | 3 | 4;
  actualTone: 0 | 1 | 2 | 3 | 4;      // After sandhi
  startMs: number;
  endMs: number;
}

export interface SpeechPracticeV2BlockContent extends BaseBlock {
  type: 'speech_practice_v2';
  instruction: string;
  text: string;                        // Full Chinese text
  pinyin: string;
  meaning: string;
  audioUrl?: string;                   // ElevenLabs reference audio
  audioDurationMs?: number;
  mfccUrl?: string;                    // Pre-computed MFCC features for speech comparison
  referenceMFCC?: ReferenceMFCC;       // Loaded MFCC data (populated at runtime)
  segments: SpeechSegment[];           // For per-word scoring
  hint?: string;
  isMandatory?: boolean;
}

// MFCC features for speech comparison
export interface ReferenceMFCC {
  coefficients: number[][];            // [numFrames][numCoeffs]
  sampleRate: number;
  hopMs: number;
  numCoeffs: number;
  durationMs: number;
  numFrames: number;
}

// 6. Reading
export interface ReadingBlockContent extends BaseBlock {
  type: 'reading';
  title: string;
  content: string; // The story text
  segmentedContent?: { 
    hanzi: string; 
    pinyin?: string;
    translation?: string;
    audioUrl?: string;
  }[]; // For Ruby text with optional vocab data
  pinyinMap?: Record<string, string>; // Optional word-level pinyin override
  weakWords?: string[]; // Words to highlight
  audioUrl?: string; // Audio for the passage (legacy single audio)
  // Per-sentence audio for sequential playback with highlighting
  sentenceAudios?: {
    audioUrl: string;
    startIndex: number; // Index in segmentedContent where this sentence starts
    endIndex: number;   // Index in segmentedContent where this sentence ends
  }[];
}

// 7. Match
export interface MatchPair {
  left: string; // e.g. Hanzi
  right: string; // e.g. Pinyin/Meaning
  id: string;
}

export interface MatchBlockContent extends BaseBlock {
  type: 'match';
  pairs: MatchPair[];
}

// 8. Fill-in-the-Blank
export interface FillBlankBlockContent extends BaseBlock {
  type: 'fill_blank';
  sentenceParts: string[]; // ["This is a ", " sentence."]
  correctOption: string;
  options: string[]; // Distractors
  audioUrl?: string; // Audio for the complete sentence
}

// 9. Translation
export interface TranslationBlockContent extends BaseBlock {
  type: 'translation';
  sourceSentence: string;
  audioUrl?: string; // Audio for the source sentence
  correctTarget: string;
  options: string[];
}

// 10. Summary
export interface SummaryBlockContent extends BaseBlock {
  type: 'summary';
  xpEarned: number;
  repairedWords: { hanzi: string; pinyin: string }[];
}

// 11. Scramble
export interface ScrambleWord {
  hanzi: string;
  pinyin?: string;
}

export interface ScrambleBlockContent extends BaseBlock {
  type: 'scramble';
  english: string;
  segments: string[]; // The bubbles (raw hanzi)
  segmentsEnriched?: ScrambleWord[]; // Enriched with pinyin from bundle generator
  correctOrder: string[]; // Or just validate concatenation
  audioUrl?: string; // Audio for the correct sentence
}

// 12. Intruder
export interface IntruderSegment {
  hanzi: string;
  pinyin?: string;
  isIntruder: boolean;
}

export interface IntruderBlockContent extends BaseBlock {
  type: 'intruder';
  sentence?: string; // The full wrong sentence
  intruderIndex?: number; // Index of the char/word to remove
  segments: { text: string; isIntruder: boolean }[];
  segmentsEnriched?: IntruderSegment[]; // Enriched with pinyin
  audioUrl?: string; // Audio for the words
}

// 13. Quiz
export interface QuizBlockContent extends BaseBlock {
  type: 'quiz';
  question: string;
  questionPinyin?: string; // Pinyin for the Chinese in the question
  options: string[];
  correctAnswer: string;
  explanation?: string;
  audioUrl?: string; // Audio for the question/word
}

// 14. Dialogue (separate from Reading)
export interface DialogueExchange {
  speaker: string;
  hanzi: string;
  pinyin?: string;
  translation?: string;
  audioUrl?: string;
}

export interface DialogueBlockContent extends BaseBlock {
  type: 'dialogue';
  title: string;
  exchanges: DialogueExchange[];
  audioUrl?: string;
}

// 15. Drag Sentence (separate from Scramble)
export interface DragSentenceBlockContent extends BaseBlock {
  type: 'drag_sentence';
  english: string;
  segments: string[];
  segmentsEnriched?: { hanzi: string; pinyin?: string }[];
  correctOrder: string[];
  audioUrl?: string;
}

// 16. Build Sentence - Fill in the blank style
export interface BuildSentenceBlockContent extends BaseBlock {
  type: 'build_sentence';
  // Sentence split around the blank: ["她是", ""] for "她是___"
  sentenceParts: string[];
  // Enriched sentence parts with pinyin
  sentencePartsEnriched?: { hanzi: string; pinyin?: string }[];
  // Word options (correct + distractors)
  options: string[];
  optionsEnriched?: { hanzi: string; pinyin?: string }[];
  // The correct answer
  correctAnswer: string;
  // English hint
  english: string;
  audioUrl?: string;
}

// 17. Explain (separate from Grammar)
export interface ExplainBlockContent extends BaseBlock {
  type: 'explain';
  title: string;
  description: string;
  examples?: { hanzi: string; pinyin?: string; translation?: string; audioUrl?: string }[];
}

// 18. Tip
export interface TipBlockContent extends BaseBlock {
  type: 'tip';
  title: string;
  content: string;
  icon?: string;
}

// Union Type
export type LessonBlock = 
  | HeroBlockContent
  | VocabularyBlockContent
  | GrammarBlockContent
  | PatternBlockContent
  | ListeningBlockContent
  | SpeakingBlockContent
  | SpeechPracticeV2BlockContent
  | ReadingBlockContent
  | MatchBlockContent
  | FillBlankBlockContent
  | TranslationBlockContent
  | SummaryBlockContent
  | ScrambleBlockContent
  | IntruderBlockContent
  | QuizBlockContent
  | DialogueBlockContent
  | DragSentenceBlockContent
  | BuildSentenceBlockContent
  | ExplainBlockContent
  | TipBlockContent;

export interface LessonData {
  id: string;
  title: string;
  blocks: LessonBlock[];
}

