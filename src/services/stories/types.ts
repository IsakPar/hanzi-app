/**
 * Stories Types
 * 
 * Types for the stories feature including catalog, downloads, and recommendations.
 */

// ═══════════════════════════════════════════════════════════════════
// CATALOG TYPES (Lightweight for browsing)
// ═══════════════════════════════════════════════════════════════════

export interface StoryCatalogItem {
  id: string;
  title: string;
  subtitle: string | null;
  author: string | null;
  topic: string | null;
  hskLevel: number;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  estimatedMinutes: number | null;
  accessTier: 'free' | 'premium';
  hasCoverImage: boolean;
}

export interface StoryCatalogResponse {
  stories: StoryCatalogItem[];
  count: number;
  offset: number;
  hasMore: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// DOWNLOAD TYPES (Full content for offline)
// ═══════════════════════════════════════════════════════════════════

export interface StorySentence {
  id: string;
  orderIndex: number;
  chinese: string;
  pinyin: string;
  english: string;
  audioUrl: string | null;
}

export interface StoryVocab {
  vocabId: string;
  hanzi: string;
  pinyin: string;
  english: string;
  contextSentence: string | null;
}

export interface StoryQuestion {
  id: string;
  orderIndex: number;
  question: string;
  questionEnglish: string | null;
  questionType: 'multiple_choice' | 'true_false' | 'short_answer' | null;
  options: any; // JSON array for multiple choice
  correctAnswer: string;
  explanation: string | null;
}

export interface StoryBundle {
  id: string;
  title: string;
  subtitle: string | null;
  author: string | null;
  description: string | null;
  topic: string | null;
  hskLevel: number;
  difficulty: 'easy' | 'medium' | 'hard' | null;
  estimatedMinutes: number | null;
  accessTier: 'free' | 'premium';
  
  // Full content
  sentences: StorySentence[];
  vocabulary: StoryVocab[];
  practiceBlocks: any[]; // Block format like lessons
  questions: StoryQuestion[];
  
  // Metadata
  downloadedAt: string;
  bundleVersion: number;
}

// ═══════════════════════════════════════════════════════════════════
// RECOMMENDATION TYPES
// ═══════════════════════════════════════════════════════════════════

export type TierName = 'comfort' | 'challenge' | 'stretch';

export interface UnknownWord {
  wordId: string;
  hanzi: string;
}

export interface RecommendedItem {
  type: 'story' | 'audiobook';
  id: string;
  title: string;
  hskLevel: number;
  comprehension: number; // 0.0 - 1.0
  totalTokens: number;
  unknownWords: UnknownWord[];
  unknownCount: number;
}

export interface TierResult {
  label: string;
  description: string;
  emoji: string;
  range: [number, number];
  items: RecommendedItem[];
}

export interface RecommendResponse {
  lessonId: string;
  knownWordCount: number;
  contentType: string;
  tiers: Record<TierName, TierResult>;
  excludedCount: number;
  generatedAt: string;
}

// ═══════════════════════════════════════════════════════════════════
// DOWNLOAD MANAGER TYPES
// ═══════════════════════════════════════════════════════════════════

export interface DownloadedStory extends StoryBundle {
  // Extra fields for local management
  localDownloadedAt: number; // Unix timestamp
  lastAccessedAt: number; // For LRU expiry
  expiresAt: number; // 30 days from download
  sizeBytes: number; // Approximate storage size
}

export interface DownloadProgress {
  phase: 'fetching' | 'storing' | 'downloading_audio' | 'complete';
  progress: number; // 0-100
  message: string;
}

export interface DownloadStatus {
  isDownloaded: boolean;
  expiresAt: number | null;
  daysRemaining: number | null;
}

