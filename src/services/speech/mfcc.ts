/**
 * MFCC (Mel-Frequency Cepstral Coefficients) Extraction
 * 
 * MFCCs capture the spectral characteristics of speech - essentially
 * "what sounds are being made". This is used to detect if the user
 * is saying Chinese-like sounds vs random gibberish.
 * 
 * Pipeline:
 * 1. Pre-emphasis (boost high frequencies)
 * 2. Framing (split into overlapping windows)
 * 3. Windowing (apply Hamming window)
 * 4. FFT (compute power spectrum)
 * 5. Mel filterbank (apply perceptual frequency scaling)
 * 6. Log (compress dynamic range)
 * 7. DCT (decorrelate filterbank outputs → MFCCs)
 * 8. CMVN (normalize per utterance)
 * 
 * All pure JS - no native modules required.
 */

import { FRAME_SIZE_MS, FRAME_HOP_MS, TARGET_SAMPLE_RATE } from './audio-analysis';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface MFCCFeatures {
  /** MFCC coefficients (frames x numCoeffs) */
  coefficients: number[][];
  
  /** Time in ms for each frame */
  times: Float32Array;
  
  /** Frame hop in ms */
  hopMs: number;
  
  /** Number of coefficients per frame */
  numCoeffs: number;
}

export interface MFCCOptions {
  /** Number of MFCC coefficients (default: 13) */
  numCoeffs?: number;
  
  /** Frame size in ms (default: 25) */
  frameSizeMs?: number;
  
  /** Frame hop in ms (default: 10) */
  hopMs?: number;
  
  /** Number of mel filters (default: 26) */
  numFilters?: number;
  
  /** Lower frequency bound in Hz (default: 80) */
  lowFreq?: number;
  
  /** Upper frequency bound in Hz (default: 7600) */
  highFreq?: number;
  
  /** Pre-emphasis coefficient (default: 0.97) */
  preEmphasis?: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

const DEFAULT_NUM_COEFFS = 13;
const DEFAULT_NUM_FILTERS = 26;
const DEFAULT_LOW_FREQ = 80;
const DEFAULT_HIGH_FREQ = 7600;
const DEFAULT_PRE_EMPHASIS = 0.97;

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Apply pre-emphasis filter to boost high frequencies.
 * y[n] = x[n] - α * x[n-1]
 */
function preEmphasis(samples: Float32Array, alpha: number): Float32Array {
  const result = new Float32Array(samples.length);
  result[0] = samples[0];
  
  for (let i = 1; i < samples.length; i++) {
    result[i] = samples[i] - alpha * samples[i - 1];
  }
  
  return result;
}

/**
 * Apply Hamming window to a frame.
 */
function hammingWindow(frame: Float32Array): Float32Array {
  const n = frame.length;
  const windowed = new Float32Array(n);
  
  for (let i = 0; i < n; i++) {
    const window = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1));
    windowed[i] = frame[i] * window;
  }
  
  return windowed;
}

/**
 * Compute power spectrum using FFT.
 * Returns the first half (positive frequencies) of |FFT|^2.
 */
function powerSpectrum(frame: Float32Array): Float32Array {
  const n = frame.length;
  const fftSize = nextPowerOf2(n);
  
  // Zero-pad to FFT size
  const padded = new Float32Array(fftSize);
  padded.set(frame);
  
  // Compute FFT (in-place, returns real and imaginary parts)
  const { real, imag } = fft(padded);
  
  // Compute power spectrum (only first half due to symmetry)
  const halfN = fftSize / 2 + 1;
  const power = new Float32Array(halfN);
  
  for (let i = 0; i < halfN; i++) {
    power[i] = real[i] * real[i] + imag[i] * imag[i];
  }
  
  return power;
}

/**
 * Simple radix-2 FFT implementation.
 */
function fft(input: Float32Array): { real: Float32Array; imag: Float32Array } {
  const n = input.length;
  
  if (n === 1) {
    return { 
      real: new Float32Array([input[0]]), 
      imag: new Float32Array([0]) 
    };
  }
  
  // Bit-reversal permutation
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  
  for (let i = 0; i < n; i++) {
    real[i] = input[bitReverse(i, Math.log2(n))];
    imag[i] = 0;
  }
  
  // Cooley-Tukey iterative FFT
  for (let s = 1; s <= Math.log2(n); s++) {
    const m = Math.pow(2, s);
    const wm_real = Math.cos(-2 * Math.PI / m);
    const wm_imag = Math.sin(-2 * Math.PI / m);
    
    for (let k = 0; k < n; k += m) {
      let w_real = 1;
      let w_imag = 0;
      
      for (let j = 0; j < m / 2; j++) {
        const t_real = w_real * real[k + j + m / 2] - w_imag * imag[k + j + m / 2];
        const t_imag = w_real * imag[k + j + m / 2] + w_imag * real[k + j + m / 2];
        
        const u_real = real[k + j];
        const u_imag = imag[k + j];
        
        real[k + j] = u_real + t_real;
        imag[k + j] = u_imag + t_imag;
        real[k + j + m / 2] = u_real - t_real;
        imag[k + j + m / 2] = u_imag - t_imag;
        
        const new_w_real = w_real * wm_real - w_imag * wm_imag;
        const new_w_imag = w_real * wm_imag + w_imag * wm_real;
        w_real = new_w_real;
        w_imag = new_w_imag;
      }
    }
  }
  
  return { real, imag };
}

function bitReverse(x: number, bits: number): number {
  let result = 0;
  for (let i = 0; i < bits; i++) {
    result = (result << 1) | (x & 1);
    x >>= 1;
  }
  return result;
}

function nextPowerOf2(n: number): number {
  return Math.pow(2, Math.ceil(Math.log2(n)));
}

/**
 * Convert frequency to Mel scale.
 */
function hzToMel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

/**
 * Convert Mel scale to frequency.
 */
function melToHz(mel: number): number {
  return 700 * (Math.pow(10, mel / 2595) - 1);
}

/**
 * Create mel filterbank matrix.
 * Returns a 2D array: filters x frequency bins
 */
function createMelFilterbank(
  numFilters: number,
  fftSize: number,
  sampleRate: number,
  lowFreq: number,
  highFreq: number
): number[][] {
  const lowMel = hzToMel(lowFreq);
  const highMel = hzToMel(Math.min(highFreq, sampleRate / 2));
  
  // Mel points evenly spaced
  const melPoints = new Float32Array(numFilters + 2);
  for (let i = 0; i < numFilters + 2; i++) {
    melPoints[i] = lowMel + (highMel - lowMel) * i / (numFilters + 1);
  }
  
  // Convert back to Hz
  const hzPoints = melPoints.map(mel => melToHz(mel));
  
  // Convert to FFT bin indices
  const binPoints = hzPoints.map(hz => Math.floor((fftSize + 1) * hz / sampleRate));
  
  // Create filterbank
  const numBins = fftSize / 2 + 1;
  const filterbank: number[][] = [];
  
  for (let i = 0; i < numFilters; i++) {
    const filter = new Array(numBins).fill(0);
    const left = binPoints[i];
    const center = binPoints[i + 1];
    const right = binPoints[i + 2];
    
    // Rising edge
    for (let j = left; j < center && j < numBins; j++) {
      filter[j] = (j - left) / (center - left);
    }
    
    // Falling edge
    for (let j = center; j < right && j < numBins; j++) {
      filter[j] = (right - j) / (right - center);
    }
    
    filterbank.push(filter);
  }
  
  return filterbank;
}

/**
 * Apply filterbank to power spectrum.
 * Returns log-mel energies.
 */
function applyFilterbank(
  powerSpec: Float32Array,
  filterbank: number[][]
): number[] {
  const numFilters = filterbank.length;
  const logMelEnergies = new Array(numFilters);
  
  for (let i = 0; i < numFilters; i++) {
    let energy = 0;
    for (let j = 0; j < powerSpec.length && j < filterbank[i].length; j++) {
      energy += powerSpec[j] * filterbank[i][j];
    }
    // Add small constant to avoid log(0)
    logMelEnergies[i] = Math.log(Math.max(energy, 1e-10));
  }
  
  return logMelEnergies;
}

/**
 * Apply DCT-II to get MFCCs from log-mel energies.
 */
function dct(logMelEnergies: number[], numCoeffs: number): number[] {
  const n = logMelEnergies.length;
  const mfccs = new Array(numCoeffs);
  
  for (let k = 0; k < numCoeffs; k++) {
    let sum = 0;
    for (let i = 0; i < n; i++) {
      sum += logMelEnergies[i] * Math.cos(Math.PI * k * (i + 0.5) / n);
    }
    mfccs[k] = sum * Math.sqrt(2 / n);
  }
  
  return mfccs;
}

// ═══════════════════════════════════════════════════════════════════════════
// MFCC EXTRACTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Extract MFCC features from audio samples.
 * 
 * @param samples - Audio samples (should be preprocessed)
 * @param sampleRate - Sample rate
 * @param options - MFCC extraction options
 * @returns MFCC features with timestamps
 */
export function extractMFCC(
  samples: Float32Array,
  sampleRate: number = TARGET_SAMPLE_RATE,
  options: MFCCOptions = {}
): MFCCFeatures {
  const {
    numCoeffs = DEFAULT_NUM_COEFFS,
    frameSizeMs = FRAME_SIZE_MS,
    hopMs = FRAME_HOP_MS,
    numFilters = DEFAULT_NUM_FILTERS,
    lowFreq = DEFAULT_LOW_FREQ,
    highFreq = DEFAULT_HIGH_FREQ,
    preEmphasis: preEmphCoeff = DEFAULT_PRE_EMPHASIS,
  } = options;
  
  // Apply pre-emphasis
  const emphasized = preEmphasis(samples, preEmphCoeff);
  
  // Frame parameters
  const frameSize = Math.floor((frameSizeMs / 1000) * sampleRate);
  const hopSize = Math.floor((hopMs / 1000) * sampleRate);
  const numFrames = Math.floor((emphasized.length - frameSize) / hopSize) + 1;
  
  if (numFrames <= 0) {
    return {
      coefficients: [],
      times: new Float32Array(0),
      hopMs,
      numCoeffs,
    };
  }
  
  // Create mel filterbank (cached for all frames)
  const fftSize = nextPowerOf2(frameSize);
  const filterbank = createMelFilterbank(numFilters, fftSize, sampleRate, lowFreq, highFreq);
  
  // Process each frame
  const coefficients: number[][] = [];
  const times = new Float32Array(numFrames);
  
  for (let i = 0; i < numFrames; i++) {
    const start = i * hopSize;
    const end = start + frameSize;
    
    // Extract frame
    const frame = emphasized.slice(start, end);
    
    // Apply Hamming window
    const windowed = hammingWindow(frame);
    
    // Compute power spectrum
    const power = powerSpectrum(windowed);
    
    // Apply mel filterbank
    const logMelEnergies = applyFilterbank(power, filterbank);
    
    // Apply DCT to get MFCCs
    const mfccs = dct(logMelEnergies, numCoeffs);
    
    coefficients.push(mfccs);
    times[i] = (start / sampleRate) * 1000;
  }
  
  return {
    coefficients,
    times,
    hopMs,
    numCoeffs,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CMVN (Cepstral Mean and Variance Normalization)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Apply Cepstral Mean and Variance Normalization.
 * This reduces speaker/microphone/room variance.
 * 
 * @param mfcc - MFCC features
 * @returns Normalized MFCC features
 */
export function applyCMVN(mfcc: MFCCFeatures): MFCCFeatures {
  const { coefficients, numCoeffs } = mfcc;
  
  if (coefficients.length === 0) {
    return mfcc;
  }
  
  // Calculate mean and variance for each coefficient
  const means = new Array(numCoeffs).fill(0);
  const variances = new Array(numCoeffs).fill(0);
  
  // Calculate means
  for (const frame of coefficients) {
    for (let i = 0; i < numCoeffs; i++) {
      means[i] += frame[i];
    }
  }
  for (let i = 0; i < numCoeffs; i++) {
    means[i] /= coefficients.length;
  }
  
  // Calculate variances
  for (const frame of coefficients) {
    for (let i = 0; i < numCoeffs; i++) {
      const diff = frame[i] - means[i];
      variances[i] += diff * diff;
    }
  }
  for (let i = 0; i < numCoeffs; i++) {
    variances[i] = Math.sqrt(variances[i] / coefficients.length);
    // Avoid division by zero
    if (variances[i] < 1e-10) variances[i] = 1;
  }
  
  // Apply normalization
  const normalizedCoeffs = coefficients.map(frame => {
    return frame.map((val, i) => (val - means[i]) / variances[i]);
  });
  
  return {
    ...mfcc,
    coefficients: normalizedCoeffs,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// EXPORTS
// ═══════════════════════════════════════════════════════════════════════════

export {
  extractMFCC,
  applyCMVN,
  hzToMel,
  melToHz,
  type MFCCFeatures,
  type MFCCOptions,
};

