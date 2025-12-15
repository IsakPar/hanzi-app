/**
 * Audio Analysis Utilities
 * 
 * Core DSP functions for speech practice:
 * - Preprocessing (resample, normalize, trim silence)
 * - Voice Activity Detection (VAD)
 * - Quality gates
 * 
 * All functions are pure JS - no native modules required.
 * Designed for 100% offline operation.
 */

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface AudioSamples {
  samples: Float32Array;
  sampleRate: number;
}

export interface VADResult {
  /** Is there enough voiced speech to score? */
  isVoicePresent: boolean;
  
  /** Ratio of voiced frames (0-1) */
  voicedRatio: number;
  
  /** Detected voiced regions */
  voicedRegions: Array<{ startMs: number; endMs: number }>;
  
  /** Estimated signal-to-noise ratio in dB */
  snrEstimate: number;
  
  /** Does this recording pass quality gate? */
  isAcceptable: boolean;
  
  /** Reason for rejection (if not acceptable) */
  rejectReason?: 'too_quiet' | 'too_noisy' | 'no_speech' | 'clipped' | 'too_short';
  
  /** RMS energy of voiced frames */
  voicedEnergy: number;
  
  /** RMS energy of unvoiced frames (noise floor) */
  noiseFloorEnergy: number;
}

export interface TrimResult {
  /** Trimmed audio samples */
  samples: Float32Array;
  
  /** How many ms trimmed from start */
  trimmedStartMs: number;
  
  /** How many ms trimmed from end */
  trimmedEndMs: number;
  
  /** Original duration in ms */
  originalDurationMs: number;
  
  /** New duration in ms */
  newDurationMs: number;
}

export interface FrameEnergy {
  /** Energy value per frame */
  energies: Float32Array;
  
  /** Time in ms for each frame */
  times: Float32Array;
  
  /** Frame hop in ms */
  hopMs: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** Target sample rate for all analysis (lower = faster processing) */
export const TARGET_SAMPLE_RATE = 16000;

/** Frame size for short-time analysis (25ms is standard) */
export const FRAME_SIZE_MS = 25;

/** Frame hop (10ms gives 100 frames/second) */
export const FRAME_HOP_MS = 10;

/** Minimum voiced ratio to consider speech present */
export const MIN_VOICED_RATIO = 0.15;

/** Minimum duration for valid recording (ms) */
export const MIN_RECORDING_MS = 300;

/** Maximum clipping ratio before rejection */
export const MAX_CLIPPING_RATIO = 0.05;

/** Minimum SNR for acceptable recording (dB) */
export const MIN_SNR_DB = 5;

// ═══════════════════════════════════════════════════════════════════════════
// RESAMPLING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Resample audio to target sample rate using linear interpolation.
 * 
 * @param audio - Input audio samples
 * @param targetRate - Target sample rate (default: 16000)
 * @returns Resampled audio
 */
export function resample(
  audio: AudioSamples,
  targetRate: number = TARGET_SAMPLE_RATE
): AudioSamples {
  const { samples, sampleRate } = audio;
  
  // No resampling needed
  if (sampleRate === targetRate) {
    return { samples: new Float32Array(samples), sampleRate };
  }
  
  const ratio = sampleRate / targetRate;
  const newLength = Math.floor(samples.length / ratio);
  const resampled = new Float32Array(newLength);
  
  for (let i = 0; i < newLength; i++) {
    const srcIndex = i * ratio;
    const srcIndexFloor = Math.floor(srcIndex);
    const srcIndexCeil = Math.min(srcIndexFloor + 1, samples.length - 1);
    const fraction = srcIndex - srcIndexFloor;
    
    // Linear interpolation
    resampled[i] = samples[srcIndexFloor] * (1 - fraction) + samples[srcIndexCeil] * fraction;
  }
  
  return { samples: resampled, sampleRate: targetRate };
}

// ═══════════════════════════════════════════════════════════════════════════
// AMPLITUDE NORMALIZATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Normalize audio amplitude to use full [-1, 1] range with headroom.
 * Also removes DC offset.
 * 
 * @param samples - Input audio samples
 * @param headroom - Headroom in dB (default: 1dB)
 * @returns Normalized samples
 */
export function normalizeAmplitude(
  samples: Float32Array,
  headroom: number = 1
): Float32Array {
  if (samples.length === 0) {
    return new Float32Array(0);
  }
  
  // Remove DC offset
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i];
  }
  const dcOffset = sum / samples.length;
  
  // Find peak amplitude
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const centered = samples[i] - dcOffset;
    const abs = Math.abs(centered);
    if (abs > peak) peak = abs;
  }
  
  // Avoid division by zero
  if (peak < 0.0001) {
    return new Float32Array(samples.length).fill(0);
  }
  
  // Calculate gain with headroom
  const headroomLinear = Math.pow(10, -headroom / 20);
  const gain = headroomLinear / peak;
  
  // Apply normalization
  const normalized = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    normalized[i] = (samples[i] - dcOffset) * gain;
  }
  
  return normalized;
}

// ═══════════════════════════════════════════════════════════════════════════
// FRAME ENERGY CALCULATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Calculate frame-level RMS energy.
 * 
 * @param samples - Audio samples
 * @param sampleRate - Sample rate
 * @param frameSizeMs - Frame size in ms
 * @param hopMs - Hop size in ms
 * @returns Frame energies with timestamps
 */
export function calculateFrameEnergy(
  samples: Float32Array,
  sampleRate: number,
  frameSizeMs: number = FRAME_SIZE_MS,
  hopMs: number = FRAME_HOP_MS
): FrameEnergy {
  const frameSize = Math.floor((frameSizeMs / 1000) * sampleRate);
  const hopSize = Math.floor((hopMs / 1000) * sampleRate);
  const numFrames = Math.floor((samples.length - frameSize) / hopSize) + 1;
  
  if (numFrames <= 0) {
    return { 
      energies: new Float32Array(0), 
      times: new Float32Array(0), 
      hopMs 
    };
  }
  
  const energies = new Float32Array(numFrames);
  const times = new Float32Array(numFrames);
  
  for (let i = 0; i < numFrames; i++) {
    const start = i * hopSize;
    const end = Math.min(start + frameSize, samples.length);
    
    // Calculate RMS
    let sumSquares = 0;
    for (let j = start; j < end; j++) {
      sumSquares += samples[j] * samples[j];
    }
    energies[i] = Math.sqrt(sumSquares / (end - start));
    times[i] = (start / sampleRate) * 1000; // Convert to ms
  }
  
  return { energies, times, hopMs };
}

/**
 * Calculate zero-crossing rate per frame.
 * High ZCR often indicates noise or unvoiced speech.
 */
export function calculateZeroCrossingRate(
  samples: Float32Array,
  sampleRate: number,
  frameSizeMs: number = FRAME_SIZE_MS,
  hopMs: number = FRAME_HOP_MS
): Float32Array {
  const frameSize = Math.floor((frameSizeMs / 1000) * sampleRate);
  const hopSize = Math.floor((hopMs / 1000) * sampleRate);
  const numFrames = Math.floor((samples.length - frameSize) / hopSize) + 1;
  
  if (numFrames <= 0) {
    return new Float32Array(0);
  }
  
  const zcr = new Float32Array(numFrames);
  
  for (let i = 0; i < numFrames; i++) {
    const start = i * hopSize;
    const end = Math.min(start + frameSize, samples.length);
    
    let crossings = 0;
    for (let j = start + 1; j < end; j++) {
      if ((samples[j] >= 0) !== (samples[j - 1] >= 0)) {
        crossings++;
      }
    }
    
    // Normalize by frame length
    zcr[i] = crossings / (end - start - 1);
  }
  
  return zcr;
}

// ═══════════════════════════════════════════════════════════════════════════
// VOICE ACTIVITY DETECTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Detect voice activity in audio.
 * Uses energy + zero-crossing rate for robust detection.
 * 
 * @param samples - Audio samples (should be normalized)
 * @param sampleRate - Sample rate
 * @returns VAD result with quality assessment
 */
export function detectVoiceActivity(
  samples: Float32Array,
  sampleRate: number
): VADResult {
  const durationMs = (samples.length / sampleRate) * 1000;
  
  // Check minimum duration
  if (durationMs < MIN_RECORDING_MS) {
    return {
      isVoicePresent: false,
      voicedRatio: 0,
      voicedRegions: [],
      snrEstimate: 0,
      isAcceptable: false,
      rejectReason: 'too_short',
      voicedEnergy: 0,
      noiseFloorEnergy: 0,
    };
  }
  
  // Check for clipping
  let clippedSamples = 0;
  for (let i = 0; i < samples.length; i++) {
    if (Math.abs(samples[i]) > 0.99) {
      clippedSamples++;
    }
  }
  const clippingRatio = clippedSamples / samples.length;
  
  if (clippingRatio > MAX_CLIPPING_RATIO) {
    return {
      isVoicePresent: false,
      voicedRatio: 0,
      voicedRegions: [],
      snrEstimate: 0,
      isAcceptable: false,
      rejectReason: 'clipped',
      voicedEnergy: 0,
      noiseFloorEnergy: 0,
    };
  }
  
  // Calculate frame features
  const { energies, times, hopMs } = calculateFrameEnergy(samples, sampleRate);
  const zcr = calculateZeroCrossingRate(samples, sampleRate);
  
  if (energies.length === 0) {
    return {
      isVoicePresent: false,
      voicedRatio: 0,
      voicedRegions: [],
      snrEstimate: 0,
      isAcceptable: false,
      rejectReason: 'too_short',
      voicedEnergy: 0,
      noiseFloorEnergy: 0,
    };
  }
  
  // Estimate noise floor from lowest 20% of energies
  const sortedEnergies = Array.from(energies).sort((a, b) => a - b);
  const noiseFloorIdx = Math.floor(sortedEnergies.length * 0.2);
  const noiseFloor = sortedEnergies[noiseFloorIdx] || 0.001;
  
  // Adaptive threshold: noise floor + 10dB
  const energyThreshold = noiseFloor * Math.pow(10, 10 / 20);
  
  // ZCR threshold for voiced speech (typically 0.02-0.15 for voiced)
  const zcrThresholdHigh = 0.25; // Above this is likely noise
  
  // Classify frames
  const isVoicedFrame: boolean[] = [];
  for (let i = 0; i < energies.length; i++) {
    const isEnergetic = energies[i] > energyThreshold;
    const isLowZCR = zcr[i] < zcrThresholdHigh;
    isVoicedFrame.push(isEnergetic && isLowZCR);
  }
  
  // Apply median smoothing to reduce isolated detections
  const smoothedVoiced = medianSmoothBooleans(isVoicedFrame, 3);
  
  // Extract voiced regions
  const voicedRegions: Array<{ startMs: number; endMs: number }> = [];
  let regionStart: number | null = null;
  
  for (let i = 0; i < smoothedVoiced.length; i++) {
    if (smoothedVoiced[i] && regionStart === null) {
      regionStart = times[i];
    } else if (!smoothedVoiced[i] && regionStart !== null) {
      voicedRegions.push({
        startMs: regionStart,
        endMs: times[i],
      });
      regionStart = null;
    }
  }
  
  // Close final region if needed
  if (regionStart !== null) {
    voicedRegions.push({
      startMs: regionStart,
      endMs: times[times.length - 1] + hopMs,
    });
  }
  
  // Calculate statistics
  const voicedCount = smoothedVoiced.filter(v => v).length;
  const voicedRatio = voicedCount / smoothedVoiced.length;
  
  // Calculate voiced energy (average of voiced frames)
  let voicedEnergySum = 0;
  let voicedEnergyCount = 0;
  for (let i = 0; i < energies.length; i++) {
    if (smoothedVoiced[i]) {
      voicedEnergySum += energies[i];
      voicedEnergyCount++;
    }
  }
  const voicedEnergy = voicedEnergyCount > 0 ? voicedEnergySum / voicedEnergyCount : 0;
  
  // Estimate SNR
  const snrEstimate = noiseFloor > 0 
    ? 20 * Math.log10(voicedEnergy / noiseFloor) 
    : 0;
  
  // Quality assessment
  const isVoicePresent = voicedRatio >= MIN_VOICED_RATIO;
  
  let isAcceptable = true;
  let rejectReason: VADResult['rejectReason'];
  
  if (voicedRatio < MIN_VOICED_RATIO) {
    isAcceptable = false;
    rejectReason = 'no_speech';
  } else if (snrEstimate < MIN_SNR_DB) {
    isAcceptable = false;
    rejectReason = 'too_noisy';
  } else if (voicedEnergy < 0.01) {
    isAcceptable = false;
    rejectReason = 'too_quiet';
  }
  
  return {
    isVoicePresent,
    voicedRatio,
    voicedRegions,
    snrEstimate,
    isAcceptable,
    rejectReason,
    voicedEnergy,
    noiseFloorEnergy: noiseFloor,
  };
}

/**
 * Apply median smoothing to boolean array.
 */
function medianSmoothBooleans(values: boolean[], windowSize: number): boolean[] {
  const result: boolean[] = [];
  const half = Math.floor(windowSize / 2);
  
  for (let i = 0; i < values.length; i++) {
    let trueCount = 0;
    let totalCount = 0;
    
    for (let j = Math.max(0, i - half); j <= Math.min(values.length - 1, i + half); j++) {
      if (values[j]) trueCount++;
      totalCount++;
    }
    
    result.push(trueCount > totalCount / 2);
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════
// SILENCE TRIMMING
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Trim leading and trailing silence from audio.
 * Uses energy-based detection with smoothing.
 * 
 * @param samples - Audio samples
 * @param sampleRate - Sample rate
 * @param options - Trimming options
 * @returns Trimmed audio with statistics
 */
export function trimSilence(
  samples: Float32Array,
  sampleRate: number,
  options: {
    /** Energy threshold relative to max (0-1), default 0.02 */
    threshold?: number;
    /** Minimum silence duration to trim (ms), default 100 */
    minSilenceMs?: number;
    /** Padding to keep at edges (ms), default 50 */
    paddingMs?: number;
  } = {}
): TrimResult {
  const {
    threshold = 0.02,
    minSilenceMs = 100,
    paddingMs = 50,
  } = options;
  
  const originalDurationMs = (samples.length / sampleRate) * 1000;
  
  if (samples.length === 0) {
    return {
      samples: new Float32Array(0),
      trimmedStartMs: 0,
      trimmedEndMs: 0,
      originalDurationMs: 0,
      newDurationMs: 0,
    };
  }
  
  // Calculate frame energies
  const { energies, times, hopMs } = calculateFrameEnergy(samples, sampleRate);
  
  // Find max energy for adaptive threshold
  let maxEnergy = 0;
  for (let i = 0; i < energies.length; i++) {
    if (energies[i] > maxEnergy) maxEnergy = energies[i];
  }
  
  const energyThreshold = maxEnergy * threshold;
  const minSilenceFrames = Math.ceil(minSilenceMs / hopMs);
  const paddingSamples = Math.floor((paddingMs / 1000) * sampleRate);
  
  // Find first frame above threshold
  let startFrame = 0;
  for (let i = 0; i < energies.length; i++) {
    if (energies[i] > energyThreshold) {
      startFrame = i;
      break;
    }
  }
  
  // Find last frame above threshold
  let endFrame = energies.length - 1;
  for (let i = energies.length - 1; i >= 0; i--) {
    if (energies[i] > energyThreshold) {
      endFrame = i;
      break;
    }
  }
  
  // Convert to sample indices with padding
  const hopSamples = Math.floor((hopMs / 1000) * sampleRate);
  let startSample = Math.max(0, startFrame * hopSamples - paddingSamples);
  let endSample = Math.min(samples.length, (endFrame + 1) * hopSamples + paddingSamples);
  
  // Don't trim if result would be too short
  if (endSample - startSample < sampleRate * 0.2) {
    startSample = 0;
    endSample = samples.length;
  }
  
  const trimmedSamples = samples.slice(startSample, endSample);
  const trimmedStartMs = (startSample / sampleRate) * 1000;
  const trimmedEndMs = ((samples.length - endSample) / sampleRate) * 1000;
  const newDurationMs = (trimmedSamples.length / sampleRate) * 1000;
  
  return {
    samples: trimmedSamples,
    trimmedStartMs,
    trimmedEndMs,
    originalDurationMs,
    newDurationMs,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// FULL PREPROCESSING PIPELINE
// ═══════════════════════════════════════════════════════════════════════════

export interface PreprocessResult {
  /** Preprocessed audio samples */
  samples: Float32Array;
  
  /** Sample rate after processing */
  sampleRate: number;
  
  /** VAD results */
  vad: VADResult;
  
  /** Trim statistics */
  trim: TrimResult;
  
  /** Is this audio usable for scoring? */
  isUsable: boolean;
  
  /** Reason if not usable */
  unusableReason?: string;
}

/**
 * Full preprocessing pipeline:
 * 1. Resample to target rate
 * 2. Normalize amplitude
 * 3. Trim silence
 * 4. VAD quality check
 * 
 * @param audio - Raw audio input
 * @returns Preprocessed audio with quality assessment
 */
export function preprocessAudio(audio: AudioSamples): PreprocessResult {
  // Step 1: Resample
  const resampled = resample(audio, TARGET_SAMPLE_RATE);
  
  // Step 2: Normalize amplitude
  const normalized = normalizeAmplitude(resampled.samples);
  
  // Step 3: Trim silence
  const trim = trimSilence(normalized, TARGET_SAMPLE_RATE);
  
  // Step 4: VAD quality check
  const vad = detectVoiceActivity(trim.samples, TARGET_SAMPLE_RATE);
  
  // Determine if usable
  let isUsable = true;
  let unusableReason: string | undefined;
  
  if (!vad.isAcceptable) {
    isUsable = false;
    switch (vad.rejectReason) {
      case 'too_quiet':
        unusableReason = "Your voice is too quiet. Try speaking louder!";
        break;
      case 'too_noisy':
        unusableReason = "There's too much background noise. Find a quieter place.";
        break;
      case 'no_speech':
        unusableReason = "We didn't hear any speech. Make sure to speak clearly.";
        break;
      case 'clipped':
        unusableReason = "The audio was too loud and distorted. Try holding the phone a bit further.";
        break;
      case 'too_short':
        unusableReason = "That was too short. Hold the button while you speak.";
        break;
      default:
        unusableReason = "Something went wrong. Please try again.";
    }
  }
  
  return {
    samples: trim.samples,
    sampleRate: TARGET_SAMPLE_RATE,
    vad,
    trim,
    isUsable,
    unusableReason,
  };
}
