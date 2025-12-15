/**
 * Speech Practice Services
 * 
 * Offline-first Mandarin pronunciation scoring.
 * Pure pitch-based tone scoring - no ML, no STT, no network.
 * 
 * Architecture:
 * - Audio recording (expo-av)
 * - Preprocessing: resample, normalize, trim silence
 * - VAD: Voice Activity Detection for quality gates
 * - Pitch: YIN-based pitch extraction with smoothing
 * - Tone scoring: Pure pitch shape matching
 * - Simple pass/fail with actionable feedback
 */

// Audio Recording
export {
  requestPermissions,
  hasPermissions,
  startRecording,
  stopRecording,
  cancelRecording,
  getRecordingStatus,
  playAudio,
  playAudioAndWait,
  getAudioDuration,
  extractAudioBuffer,
  extractAudioWithMetadata,
} from './audio-recorder';

// Audio Analysis
export {
  // Preprocessing
  resample,
  normalizeAmplitude,
  trimSilence,
  preprocessAudio,
  
  // Energy analysis
  calculateFrameEnergy,
  calculateZeroCrossingRate,
  
  // VAD
  detectVoiceActivity,
  
  // Constants
  TARGET_SAMPLE_RATE,
  FRAME_SIZE_MS,
  FRAME_HOP_MS,
  
  // Types
  type AudioSamples,
  type VADResult,
  type TrimResult,
  type FrameEnergy,
  type PreprocessResult,
} from './audio-analysis';

// WAV Decoding
export {
  decodeWavFile,
  downsample,
  stereoToMono,
} from './wav-decoder';

// Pitch Detection
export {
  detectPitchFromWindow,
  extractPitchContour,
  normalizePitchContour,
  smoothPitchContour,
  extractSegmentPitch,
  getContourConfidence,
  zScoreNormalizePitch,
  medianFilterPitch,
  savitzkyGolaySmooth,
  cleanPitchContour,
} from './pitch-detector';

// Tone Classification
export {
  classifyTone,
  getToneConfidence,
  getToneDescription,
  tonesAreClose,
} from './tone-classifier';

// ═══════════════════════════════════════════════════════════════════════════
// OFFLINE TONE SCORER (Primary API - based on PRD)
// ═══════════════════════════════════════════════════════════════════════════

export {
  scoreWord,
  extractTonesFromSegments,
  type ToneScoringResult,
  type WordMetadata,
} from './offline-tone-scorer';

// ═══════════════════════════════════════════════════════════════════════════
// LEGACY EXPORTS (for gradual migration)
// ═══════════════════════════════════════════════════════════════════════════

// DTW (still useful for advanced features later)
export {
  computeDTW,
  alignPitchContours,
  cosineSimilarity,
  normalizedDTWDistance,
  comparePitchContours,
  computeConstrainedDTW,
  compareMFCC,
  euclideanDistance,
  vectorEuclideanDistance,
  vectorCosineDistance,
  type ConstrainedDTWOptions,
  type ConstrainedDTWResult,
} from './dtw';

// MFCC (kept for future phase 2)
export {
  extractMFCC,
  applyCMVN,
  hzToMel,
  melToHz,
  type MFCCFeatures,
  type MFCCOptions,
} from './mfcc';

// Old scorer (kept for reference, will be removed)
export {
  scoreSpeech,
  getPerformanceLabel,
  generateTips,
} from './speech-scorer';
