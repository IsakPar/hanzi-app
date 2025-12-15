/**
 * Speech Practice Services
 * 
 * On-device speech recognition for Chinese pronunciation practice.
 * Uses audio-to-audio matching against Azure TTS reference recordings.
 * 
 * Architecture:
 * - Preprocessing: resample, normalize, trim silence
 * - VAD: Voice Activity Detection for quality gates
 * - Pitch: YIN-based pitch extraction with smoothing
 * - MFCC: Spectral features for sound similarity (catches gibberish)
 * - DTW: Dynamic Time Warping for time-alignment
 * - Scoring: Multi-layer scoring (sound + tone + rhythm)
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

// Audio Analysis (NEW)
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
  // Enhanced pitch processing (NEW)
  zScoreNormalizePitch,
  medianFilterPitch,
  savitzkyGolaySmooth,
  cleanPitchContour,
} from './pitch-detector';

// Dynamic Time Warping
export {
  // Standard DTW
  computeDTW,
  alignPitchContours,
  cosineSimilarity,
  normalizedDTWDistance,
  comparePitchContours,
  
  // Constrained DTW (Sakoe-Chiba) - NEW
  computeConstrainedDTW,
  compareMFCC,
  
  // Distance functions
  euclideanDistance,
  vectorEuclideanDistance,
  vectorCosineDistance,
  
  // Types
  type ConstrainedDTWOptions,
  type ConstrainedDTWResult,
} from './dtw';

// Tone Classification
export {
  classifyTone,
  getToneConfidence,
  getToneDescription,
  tonesAreClose,
} from './tone-classifier';

// MFCC Extraction (NEW)
export {
  extractMFCC,
  applyCMVN,
  hzToMel,
  melToHz,
  type MFCCFeatures,
  type MFCCOptions,
} from './mfcc';

// Scoring
export {
  scoreSpeech,
  getPerformanceLabel,
  generateTips,
} from './speech-scorer';

// Whisper Speech Recognition (NEW)
export {
  initializeWhisper,
  isWhisperReady,
  isWhisperInitializing,
  transcribeAudio,
  compareTranscription,
  releaseWhisper,
  type TranscriptionResult,
  type TranscriptionSegment,
} from './whisper';

