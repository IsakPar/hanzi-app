/**
 * Content Download Types
 * 
 * Types for HSK level downloads and vocabulary cache
 */

/** Vocabulary entry from the download */
export interface VocabDownload {
  id: string;
  hanzi: string;
  pinyin: string;
  english: string;
  category: string;
  hskLevel: number;
  introLessonIndex: number;
  wordAudioR2Key: string | null;
  exampleChinese: string | null;
  examplePinyin: string | null;
  exampleEnglish: string | null;
  exampleAudioR2Key: string | null;
}

/** Slot with alternatives for practice variation */
export interface SlotDownload {
  wordId: string;
  hanzi: string;
  position: number;
  isFocus: boolean;
  alternatives: string[];  // Word IDs of approved alternatives
}

/** Practice data for immersive lesson practice */
export interface LessonPracticeData {
  slots: SlotDownload[];
  connectedWords: string[];  // Word IDs of approved connected words
}

/** Lesson entry from the download */
export interface LessonDownload {
  id: string;
  lessonNumber: number;
  title: string;
  description: string | null;
  targetVocabulary: string[];
  practiceData?: LessonPracticeData;  // Slots with alternatives + connected words
}

/** Complete HSK level download package */
export interface HskLevelDownload {
  hskLevel: number;
  contentVersion: string;
  schemaVersion: number;
  downloadedAt: string;
  vocabulary: VocabDownload[];
  lessons: LessonDownload[];
  stats: {
    totalWords: number;
    totalLessons: number;
  };
}

/** Version check response */
export interface HskLevelVersion {
  hskLevel: number;
  contentVersion: string;
  vocabCount: number;
  lessonCount: number;
}

/** Download metadata stored locally */
export interface DownloadMeta {
  hskLevel: number;
  contentVersion: string;
  schemaVersion: number;
  downloadedAt: number;
  vocabCount: number;
  lessonCount: number;
}

/** Cached vocabulary entry (for practice) */
export interface CachedVocab {
  id: string;
  hanzi: string;
  pinyin: string;
  english: string;
  category: string;
  hskLevel: number;
  introLessonIndex: number;
  // Audio and example sentence data
  wordAudioKey: string | null;
  exampleChinese: string | null;
  examplePinyin: string | null;
  exampleEnglish: string | null;
  exampleAudioKey: string | null;
}

/** Cached lesson entry */
export interface CachedLesson {
  id: string;
  lessonNumber: number;
  title: string;
  description: string | null;
  hskLevel: number;
  targetVocabulary: string[];
  practiceData?: LessonPracticeData;
}

// ═══════════════════════════════════════════════════════════════════
// R2 CURRICULUM TYPES (from Release Manager bundles)
// ═══════════════════════════════════════════════════════════════════

/** Latest release info from /v1/releases/:hsk/latest */
export interface R2ReleaseInfo {
  hskLevel: number;
  available: boolean;
  version: string;
  path: string;
  createdAt: string;
}

/** Full curriculum bundle from /v1/releases/:hsk/curriculum */
export interface R2Curriculum {
  version: string;
  hskLevel: number;
  createdAt: string;
  units: R2Unit[];
  ungroupedLessons: R2Lesson[];
  vocabulary: R2Vocab[];
  stats: {
    unitCount: number;
    lessonCount: number;
    vocabCount: number;
    audioFileCount: number;
    totalAudioSize: number;
  };
}

/** Unit containing lessons */
export interface R2Unit {
  id: string;
  unitNumber: number;
  title: string;
  description: string | null;
  gradientStart: string | null;
  gradientEnd: string | null;
  accentColor: string | null;
  lessons: R2Lesson[];
}

/** Lesson from R2 bundle */
export interface R2Lesson {
  id: string;
  lessonNumber: number;
  title: string;
  subtitle: string | null;
  type: 'lesson' | 'speaking' | 'mini_test' | 'hsk_test';
  difficulty: string;
  estimatedMinutes: number;
  description: string | null;
  grammarPoints: string[] | null;
  tags: string[] | null;
  targetVocabulary: string[];
  blocks: R2Block[];
}

/** Block from R2 bundle (portal format) */
export interface R2Block {
  type: string;
  order: number;
  content: Record<string, any>;
}

/** Vocabulary from R2 bundle */
export interface R2Vocab {
  id: string;
  hanzi: string;
  pinyin: string;
  english: string;
  category: string | null;
  tags: string[] | null;
  audioFile: string | null;
  exampleChinese: string | null;
  examplePinyin: string | null;
  exampleEnglish: string | null;
}

