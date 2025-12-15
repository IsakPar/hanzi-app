/**
 * Handwriting Services - Public API
 * 
 * Single entry point for all handwriting-related services.
 */

// Character data loading
export {
  getCharacterData,
  isCharacterSupported,
  getCharactersData,
  filterSupportedCharacters,
  getStrokeCount,
  extractChineseCharacters,
  getDatabaseSize,
  clearCache,
  preloadCharacters,
} from './character-loader';

// Stroke matching
export {
  matchStroke,
  matchAllStrokes,
  findBestMatchingStroke,
  getStrokeDirection,
  normalizeToCharacterSpace,
} from './stroke-matcher';

// Scoring
export {
  calculateWritingScore,
  getPerformanceLabel,
  isScorePassingForSmartLayer,
} from './scoring-engine';

// Analytics (Smart Layer integration)
export {
  HandwritingAnalytics,
  logHandwritingPractice,
  getCharacterStats,
  getAllCharacterStats,
  getWeakCharacters,
  getInsights,
} from './analytics';

// Re-export types for convenience
export type {
  CharacterData,
  Point,
  UserStroke,
  StrokeScore,
  StrokeDirection,
  WritingResult,
  PracticeMode,
  PracticePhase,
  WritingSessionState,
  CanvasConfig,
  HandwritingEventMetadata,
  WritingWord,
  WordSelectionFilter,
} from '../../types/handwriting';

export { DEFAULT_CANVAS_CONFIG } from '../../types/handwriting';

