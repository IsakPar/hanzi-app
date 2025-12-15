/**
 * Content Service
 * 
 * Exports for content downloading, caching, and resolution.
 */

// Types
export type {
  VocabDownload,
  LessonDownload,
  HskLevelDownload,
  HskLevelVersion,
  DownloadMeta,
  CachedVocab,
  CachedLesson,
  // R2 Curriculum Types
  R2ReleaseInfo,
  R2Curriculum,
  R2Unit,
  R2Lesson,
  R2Block,
  R2Vocab,
} from './types';

// Cache functions
export {
  storeHskLevel,
  getVocabById,
  getVocabByIds,
  getVocabByLevel,
  getVocabForLesson,
  getLessonsByLevel,
  getLesson,
  getDownloadMeta,
  getDownloadedLevels,
  isLevelDownloaded,
  clearLevel,
  clearAll,
  getCacheStats,
} from './cache';

// Downloader functions
export {
  initDownloader,
  checkForUpdates,
  downloadHskLevel,
  ensureHskLevelDownloaded,
  syncHskLevel,
} from './downloader';
export type { DownloadProgress } from './downloader';

// Resolver for practice queue
export { createWordResolver } from './resolver';

// R2 Release functions
export {
  fetchLatestRelease,
  checkForNewVersion,
  fetchCurriculum,
  fetchCurriculumVersion,
  getVocabAudioUrl,
  getAudioBaseUrl,
} from './releases';

// Block mapping (R2 → App format)
export {
  mapR2BlockToAppBlocks,
  mapR2LessonToAppLesson,
  mapR2LessonsToAppLessons,
  setBlockMapperContext,
} from './block-mapper';
export type { BlockMapperContext } from './block-mapper';

