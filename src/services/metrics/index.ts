/**
 * Progress Metrics Engine
 * Learning progress tracking and intelligent scheduling
 */

// Public API
export {
  initialize,
  reset,
  isEnabled,
  recordPractice,
  recordStrengthEvent,
  recordStrengthEvents,
  getMetric,
  getMetrics,
  getQueue,
  getDueCount,
  updatePosition,
  getPosition,
  syncMetas,
  getPendingCount,
  prune,
  refreshMetrics,
  getBuckets,
  getAverageMetric,
  getWeakestWords,
  getVocabDistribution,
  type RecordInput,
  type PracticeMode,
  type MetaInput,
  type BucketCounts,
  type InitOptions,
} from './engine';

export {
  configure as configureSync,
  startNetworkMonitoring,
  startPeriodicSync,
  stopPeriodicSync,
  syncNow,
  syncOnEvent,
  downloadRecords,
  getSyncStatus,
} from './sync';

// Types
export type { 
  QueueItem, 
  AttemptQuality,
  StrengthEvent,
  TargetType,
  EventSource,
} from './types';

export { 
  qualityFromAttempts, 
  WEIGHT_BY_QUALITY,
  TARGET_TYPE_MAP,
  SOURCE_TO_MODE,
} from './types';

// Weights config
export {
  WEIGHT_BY_SOURCE,
  COMPOSITE_WEIGHTS,
  MAX_PASSIVE_PER_WORD_PER_DAY,
  getEventWeight,
  isDirectPractice,
  isPassiveExposure,
  isLessonSource,
  getSourceCategory,
} from './weights';

