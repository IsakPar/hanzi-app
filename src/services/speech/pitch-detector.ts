/**
 * Pure JS Pitch Detection using Autocorrelation
 * 
 * Detects fundamental frequency (F0) from audio samples.
 * Optimized for human voice range (80-400 Hz).
 */

import { PitchContour, PitchPoint, DEFAULT_SPEECH_CONFIG } from '../../types/speech';

const { pitchMinHz, pitchMaxHz, sampleRate } = DEFAULT_SPEECH_CONFIG;

/**
 * Detect pitch from a single window of audio samples using autocorrelation.
 * 
 * @param buffer - Audio samples (Float32Array, normalized -1 to 1)
 * @param sampleRate - Sample rate in Hz
 * @returns Detected frequency in Hz, or 0 if unvoiced/unclear
 */
export function detectPitchFromWindow(
  buffer: Float32Array,
  sampleRate: number = DEFAULT_SPEECH_CONFIG.sampleRate
): PitchPoint {
  const minPeriod = Math.floor(sampleRate / pitchMaxHz);
  const maxPeriod = Math.floor(sampleRate / pitchMinHz);
  
  // Ensure we have enough samples
  if (buffer.length < maxPeriod * 2) {
    return { time: 0, frequency: 0, confidence: 0 };
  }
  
  // Calculate RMS (root mean square) for volume detection
  let sumSquares = 0;
  for (let i = 0; i < buffer.length; i++) {
    sumSquares += buffer[i] * buffer[i];
  }
  const rms = Math.sqrt(sumSquares / buffer.length);
  
  // If too quiet, consider unvoiced
  if (rms < 0.01) {
    return { time: 0, frequency: 0, confidence: 0 };
  }
  
  // Autocorrelation
  let bestCorrelation = 0;
  let bestPeriod = 0;
  
  // Normalize by first correlation (at lag 0)
  let normalization = 0;
  for (let i = 0; i < buffer.length; i++) {
    normalization += buffer[i] * buffer[i];
  }
  
  for (let period = minPeriod; period <= maxPeriod; period++) {
    let correlation = 0;
    
    for (let i = 0; i < buffer.length - period; i++) {
      correlation += buffer[i] * buffer[i + period];
    }
    
    // Normalize correlation
    const normalizedCorrelation = correlation / normalization;
    
    if (normalizedCorrelation > bestCorrelation) {
      bestCorrelation = normalizedCorrelation;
      bestPeriod = period;
    }
  }
  
  // If correlation is too low, consider unvoiced
  if (bestCorrelation < 0.3 || bestPeriod === 0) {
    return { time: 0, frequency: 0, confidence: bestCorrelation };
  }
  
  // Parabolic interpolation for sub-sample accuracy
  const frequency = sampleRate / bestPeriod;
  
  return {
    time: 0,
    frequency,
    confidence: Math.min(1, bestCorrelation),
  };
}

/**
 * Extract pitch contour from full audio buffer.
 * Analyzes overlapping windows to get pitch over time.
 * 
 * @param audioBuffer - Full audio samples
 * @param sampleRate - Sample rate in Hz  
 * @param windowMs - Analysis window size in milliseconds
 * @param hopMs - Hop size between windows in milliseconds
 */
export function extractPitchContour(
  audioBuffer: Float32Array,
  sampleRate: number = DEFAULT_SPEECH_CONFIG.sampleRate,
  windowMs: number = 50,
  hopMs: number = 10
): PitchContour {
  const windowSamples = Math.floor((windowMs / 1000) * sampleRate);
  const hopSamples = Math.floor((hopMs / 1000) * sampleRate);
  
  const times: number[] = [];
  const frequencies: number[] = [];
  const confidence: number[] = [];
  
  for (let start = 0; start + windowSamples < audioBuffer.length; start += hopSamples) {
    const window = audioBuffer.slice(start, start + windowSamples);
    const result = detectPitchFromWindow(window, sampleRate);
    
    const timeMs = (start / sampleRate) * 1000;
    times.push(timeMs);
    frequencies.push(result.frequency);
    confidence.push(result.confidence);
  }
  
  return { times, frequencies, confidence };
}

/**
 * Normalize pitch contour to relative values (0-1 scale).
 * This makes comparison speaker-independent.
 * 
 * @param contour - Raw pitch contour
 * @returns Normalized contour where pitch is relative to speaker's range
 */
export function normalizePitchContour(contour: PitchContour): PitchContour {
  // Filter out unvoiced frames (frequency = 0)
  const voicedFrequencies = contour.frequencies.filter(f => f > 0);
  
  if (voicedFrequencies.length === 0) {
    return contour;
  }
  
  // Find speaker's pitch range
  const minPitch = Math.min(...voicedFrequencies);
  const maxPitch = Math.max(...voicedFrequencies);
  const range = maxPitch - minPitch;
  
  if (range < 10) {
    // Very flat pitch - normalize to 0.5
    return {
      ...contour,
      frequencies: contour.frequencies.map(f => f > 0 ? 0.5 : 0),
    };
  }
  
  // Normalize to 0-1 range
  const normalizedFrequencies = contour.frequencies.map(f => {
    if (f === 0) return 0;
    return (f - minPitch) / range;
  });
  
  return {
    ...contour,
    frequencies: normalizedFrequencies,
  };
}

/**
 * Z-score normalize pitch contour.
 * Better for cross-speaker comparison than min-max normalization.
 * 
 * @param contour - Raw pitch contour
 * @returns Z-score normalized contour (voiced frames only)
 */
export function zScoreNormalizePitch(contour: PitchContour): PitchContour {
  // Filter out unvoiced frames
  const voicedFrequencies = contour.frequencies.filter(f => f > 0);
  
  if (voicedFrequencies.length === 0) {
    return contour;
  }
  
  // Calculate mean
  const mean = voicedFrequencies.reduce((a, b) => a + b, 0) / voicedFrequencies.length;
  
  // Calculate standard deviation
  const variance = voicedFrequencies.reduce((sum, f) => sum + (f - mean) ** 2, 0) / voicedFrequencies.length;
  const std = Math.sqrt(variance);
  
  // Avoid division by zero
  if (std < 1) {
    return {
      ...contour,
      frequencies: contour.frequencies.map(f => f > 0 ? 0 : 0),
    };
  }
  
  // Z-score normalize
  const normalizedFrequencies = contour.frequencies.map(f => {
    if (f === 0) return 0;
    return (f - mean) / std;
  });
  
  return {
    ...contour,
    frequencies: normalizedFrequencies,
  };
}

/**
 * Apply median filter to remove pitch outliers.
 * More robust than simple averaging for pitch tracks.
 * 
 * @param contour - Pitch contour
 * @param windowSize - Filter window size (should be odd)
 * @returns Filtered contour
 */
export function medianFilterPitch(contour: PitchContour, windowSize: number = 5): PitchContour {
  const half = Math.floor(windowSize / 2);
  const filtered: number[] = [];
  
  for (let i = 0; i < contour.frequencies.length; i++) {
    // Skip unvoiced frames
    if (contour.frequencies[i] === 0) {
      filtered.push(0);
      continue;
    }
    
    // Collect window values (only voiced)
    const window: number[] = [];
    for (let j = Math.max(0, i - half); j <= Math.min(contour.frequencies.length - 1, i + half); j++) {
      if (contour.frequencies[j] > 0) {
        window.push(contour.frequencies[j]);
      }
    }
    
    if (window.length === 0) {
      filtered.push(0);
    } else {
      // Sort and take median
      window.sort((a, b) => a - b);
      const median = window[Math.floor(window.length / 2)];
      filtered.push(median);
    }
  }
  
  return {
    ...contour,
    frequencies: filtered,
  };
}

/**
 * Apply Savitzky-Golay smoothing to pitch contour.
 * Preserves peaks and valleys better than simple moving average.
 * Uses quadratic polynomial fitting with window size 5.
 * 
 * @param contour - Pitch contour  
 * @returns Smoothed contour
 */
export function savitzkyGolaySmooth(contour: PitchContour): PitchContour {
  // Savitzky-Golay coefficients for window=5, polynomial=2
  // These coefficients smooth while preserving shape
  const coeffs = [-3, 12, 17, 12, -3];
  const norm = 35;
  const half = 2;
  
  const smoothed: number[] = [];
  
  for (let i = 0; i < contour.frequencies.length; i++) {
    // Handle edges - just copy
    if (i < half || i >= contour.frequencies.length - half) {
      smoothed.push(contour.frequencies[i]);
      continue;
    }
    
    // Skip if center is unvoiced
    if (contour.frequencies[i] === 0) {
      smoothed.push(0);
      continue;
    }
    
    // Apply filter
    let sum = 0;
    let validCount = 0;
    for (let j = -half; j <= half; j++) {
      const val = contour.frequencies[i + j];
      if (val > 0) {
        sum += val * coeffs[j + half];
        validCount++;
      }
    }
    
    if (validCount >= 3) {
      smoothed.push(Math.max(0, sum / norm));
    } else {
      smoothed.push(contour.frequencies[i]);
    }
  }
  
  return {
    ...contour,
    frequencies: smoothed,
  };
}

/**
 * Full pitch cleaning pipeline:
 * 1. Median filter (remove outliers)
 * 2. Savitzky-Golay smooth (preserve shape)
 * 3. Z-score normalize (speaker-independent)
 * 
 * @param contour - Raw pitch contour
 * @returns Cleaned and normalized contour
 */
export function cleanPitchContour(contour: PitchContour): PitchContour {
  const median = medianFilterPitch(contour, 5);
  const smoothed = savitzkyGolaySmooth(median);
  const normalized = zScoreNormalizePitch(smoothed);
  return normalized;
}

/**
 * Smooth pitch contour to reduce noise.
 * Uses simple moving average.
 */
export function smoothPitchContour(contour: PitchContour, windowSize: number = 3): PitchContour {
  const smoothed: number[] = [];
  const half = Math.floor(windowSize / 2);
  
  for (let i = 0; i < contour.frequencies.length; i++) {
    let sum = 0;
    let count = 0;
    
    for (let j = Math.max(0, i - half); j <= Math.min(contour.frequencies.length - 1, i + half); j++) {
      if (contour.frequencies[j] > 0) {
        sum += contour.frequencies[j];
        count++;
      }
    }
    
    smoothed.push(count > 0 ? sum / count : 0);
  }
  
  return {
    ...contour,
    frequencies: smoothed,
  };
}

/**
 * Extract pitch contour for a specific time segment.
 */
export function extractSegmentPitch(
  contour: PitchContour,
  startMs: number,
  endMs: number
): PitchContour {
  const times: number[] = [];
  const frequencies: number[] = [];
  const confidence: number[] = [];
  
  for (let i = 0; i < contour.times.length; i++) {
    if (contour.times[i] >= startMs && contour.times[i] <= endMs) {
      times.push(contour.times[i] - startMs);
      frequencies.push(contour.frequencies[i]);
      confidence.push(contour.confidence[i]);
    }
  }
  
  return { times, frequencies, confidence };
}

/**
 * Calculate average confidence for a contour.
 */
export function getContourConfidence(contour: PitchContour): number {
  if (contour.confidence.length === 0) return 0;
  
  const voicedConfidences = contour.confidence.filter((c, i) => contour.frequencies[i] > 0);
  if (voicedConfidences.length === 0) return 0;
  
  return voicedConfidences.reduce((a, b) => a + b, 0) / voicedConfidences.length;
}

