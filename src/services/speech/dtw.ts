/**
 * Dynamic Time Warping (DTW) Implementation
 * 
 * Aligns two time series (pitch contours) that may have different lengths
 * or speeds. Essential for comparing user speech to reference audio.
 * 
 * Includes:
 * - Standard DTW
 * - Sakoe-Chiba constrained DTW (faster, prevents pathological alignments)
 * - Multi-dimensional DTW for MFCC comparison
 * - Early abandonment for performance
 */

import { PitchContour } from '../../types/speech';

// ═══════════════════════════════════════════════════════════════════════════
// DISTANCE FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/** Euclidean distance between two scalars */
export function euclideanDistance(a: number, b: number): number {
  return Math.abs(a - b);
}

/** Euclidean distance between two vectors */
export function vectorEuclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) return Infinity;
  
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

/** Cosine distance between two vectors (1 - cosine similarity) */
export function vectorCosineDistance(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 1;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 1;
  
  const similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  return 1 - similarity;
}

// ═══════════════════════════════════════════════════════════════════════════
// STANDARD DTW
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compute DTW distance between two sequences.
 * Returns both the distance and the alignment path.
 * 
 * @param seq1 - First sequence (reference)
 * @param seq2 - Second sequence (user)
 * @returns Object with distance and aligned sequences
 */
export function computeDTW(
  seq1: number[],
  seq2: number[]
): { distance: number; path: [number, number][] } {
  const n = seq1.length;
  const m = seq2.length;
  
  if (n === 0 || m === 0) {
    return { distance: Infinity, path: [] };
  }
  
  // Create cost matrix
  const dtw: number[][] = Array(n + 1)
    .fill(null)
    .map(() => Array(m + 1).fill(Infinity));
  
  dtw[0][0] = 0;
  
  // Fill cost matrix
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = Math.abs(seq1[i - 1] - seq2[j - 1]);
      dtw[i][j] = cost + Math.min(
        dtw[i - 1][j],     // insertion
        dtw[i][j - 1],     // deletion
        dtw[i - 1][j - 1]  // match
      );
    }
  }
  
  // Backtrack to find optimal path
  const path: [number, number][] = [];
  let i = n;
  let j = m;
  
  while (i > 0 && j > 0) {
    path.unshift([i - 1, j - 1]);
    
    const diag = dtw[i - 1][j - 1];
    const left = dtw[i][j - 1];
    const up = dtw[i - 1][j];
    
    if (diag <= left && diag <= up) {
      i--;
      j--;
    } else if (left < up) {
      j--;
    } else {
      i--;
    }
  }
  
  return {
    distance: dtw[n][m],
    path,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CONSTRAINED DTW (SAKOE-CHIBA BAND)
// ═══════════════════════════════════════════════════════════════════════════

export interface ConstrainedDTWOptions {
  /** Band width as ratio of sequence length (0.1 = 10%), default 0.2 */
  bandwidthRatio?: number;
  
  /** Distance function: 'euclidean' or 'cosine', default 'euclidean' */
  distanceFunc?: 'euclidean' | 'cosine';
  
  /** Early exit if partial distance exceeds this threshold */
  earlyExitThreshold?: number;
}

export interface ConstrainedDTWResult {
  /** Total DTW distance */
  distance: number;
  
  /** Normalized distance (distance / path length) */
  normalizedDistance: number;
  
  /** Alignment path (indices into seq1, seq2) */
  path: [number, number][];
  
  /** Similarity score (0-100) */
  similarity: number;
  
  /** Did early exit occur? */
  earlyExit: boolean;
}

/**
 * Constrained DTW with Sakoe-Chiba band.
 * 
 * This is faster than full DTW and prevents pathological alignments
 * where one sequence is stretched too much.
 * 
 * @param seq1 - First sequence (1D array or 2D array of vectors)
 * @param seq2 - Second sequence
 * @param options - Constraint options
 * @returns DTW result with similarity score
 */
export function computeConstrainedDTW(
  seq1: number[] | number[][],
  seq2: number[] | number[][],
  options: ConstrainedDTWOptions = {}
): ConstrainedDTWResult {
  const {
    bandwidthRatio = 0.2,
    distanceFunc = 'euclidean',
    earlyExitThreshold = Infinity,
  } = options;
  
  const n = seq1.length;
  const m = seq2.length;
  
  if (n === 0 || m === 0) {
    return {
      distance: Infinity,
      normalizedDistance: Infinity,
      path: [],
      similarity: 0,
      earlyExit: false,
    };
  }
  
  // Determine if 1D or 2D sequences
  const is2D = Array.isArray(seq1[0]);
  
  // Distance function
  const dist = is2D
    ? (i: number, j: number) => {
        const a = seq1[i] as number[];
        const b = seq2[j] as number[];
        return distanceFunc === 'cosine' 
          ? vectorCosineDistance(a, b) 
          : vectorEuclideanDistance(a, b);
      }
    : (i: number, j: number) => {
        const a = seq1[i] as number;
        const b = seq2[j] as number;
        return Math.abs(a - b);
      };
  
  // Calculate Sakoe-Chiba band width
  const bandwidth = Math.ceil(Math.max(n, m) * bandwidthRatio);
  
  // Create cost matrix (only band, rest is Infinity)
  const dtw: number[][] = Array(n + 1)
    .fill(null)
    .map(() => Array(m + 1).fill(Infinity));
  
  dtw[0][0] = 0;
  
  let earlyExit = false;
  
  // Fill cost matrix within band
  for (let i = 1; i <= n; i++) {
    // Sakoe-Chiba band: j is constrained based on i
    const jCenter = Math.round((i / n) * m);
    const jMin = Math.max(1, jCenter - bandwidth);
    const jMax = Math.min(m, jCenter + bandwidth);
    
    let rowMin = Infinity;
    
    for (let j = jMin; j <= jMax; j++) {
      const cost = dist(i - 1, j - 1);
      dtw[i][j] = cost + Math.min(
        dtw[i - 1][j],
        dtw[i][j - 1],
        dtw[i - 1][j - 1]
      );
      
      if (dtw[i][j] < rowMin) rowMin = dtw[i][j];
    }
    
    // Early exit check
    if (rowMin > earlyExitThreshold) {
      earlyExit = true;
      break;
    }
  }
  
  const distance = dtw[n][m];
  
  // Backtrack to find path (if not early exit)
  const path: [number, number][] = [];
  
  if (!earlyExit && distance !== Infinity) {
    let i = n;
    let j = m;
    
    while (i > 0 && j > 0) {
      path.unshift([i - 1, j - 1]);
      
      const diag = dtw[i - 1]?.[j - 1] ?? Infinity;
      const left = dtw[i]?.[j - 1] ?? Infinity;
      const up = dtw[i - 1]?.[j] ?? Infinity;
      
      if (diag <= left && diag <= up) {
        i--;
        j--;
      } else if (left < up) {
        j--;
      } else {
        i--;
      }
    }
  }
  
  // Calculate normalized distance and similarity
  const pathLength = path.length || 1;
  const normalizedDistance = distance / pathLength;
  
  // Convert to 0-100 similarity score
  // Lower distance = higher similarity
  // Use exponential decay for intuitive scaling
  const maxExpectedDistance = is2D ? 2.0 : 1.0; // Adjust based on expected range
  const similarity = Math.round(
    Math.max(0, Math.min(100, 100 * Math.exp(-normalizedDistance / maxExpectedDistance)))
  );
  
  return {
    distance,
    normalizedDistance,
    path,
    similarity,
    earlyExit,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// MFCC DTW (for multi-dimensional features)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compare two MFCC feature sequences using constrained DTW.
 * 
 * @param mfcc1 - Reference MFCC (2D array: frames x coefficients)
 * @param mfcc2 - User MFCC
 * @param options - DTW options
 * @returns Similarity result
 */
export function compareMFCC(
  mfcc1: number[][],
  mfcc2: number[][],
  options: ConstrainedDTWOptions = {}
): ConstrainedDTWResult {
  // Use cosine distance for MFCC (works better than Euclidean)
  return computeConstrainedDTW(mfcc1, mfcc2, {
    ...options,
    distanceFunc: 'cosine',
  });
}

/**
 * Align two pitch contours using DTW.
 * Returns aligned versions of both contours (same length).
 */
export function alignPitchContours(
  reference: PitchContour,
  user: PitchContour
): { alignedRef: number[]; alignedUser: number[] } {
  // Filter to only voiced frames for comparison
  const refFiltered = reference.frequencies;
  const userFiltered = user.frequencies;
  
  const { path } = computeDTW(refFiltered, userFiltered);
  
  const alignedRef: number[] = [];
  const alignedUser: number[] = [];
  
  for (const [i, j] of path) {
    alignedRef.push(refFiltered[i] || 0);
    alignedUser.push(userFiltered[j] || 0);
  }
  
  return { alignedRef, alignedUser };
}

/**
 * Calculate cosine similarity between two aligned sequences.
 * Returns value between 0 (completely different) and 1 (identical).
 */
export function cosineSimilarity(seq1: number[], seq2: number[]): number {
  if (seq1.length !== seq2.length || seq1.length === 0) {
    return 0;
  }
  
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;
  
  for (let i = 0; i < seq1.length; i++) {
    dotProduct += seq1[i] * seq2[i];
    norm1 += seq1[i] * seq1[i];
    norm2 += seq2[i] * seq2[i];
  }
  
  if (norm1 === 0 || norm2 === 0) {
    return 0;
  }
  
  return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
}

/**
 * Calculate normalized DTW distance (0-1 scale where 0 is identical).
 */
export function normalizedDTWDistance(seq1: number[], seq2: number[]): number {
  const { distance } = computeDTW(seq1, seq2);
  const maxLen = Math.max(seq1.length, seq2.length);
  
  if (maxLen === 0) return 1;
  
  // Normalize by path length
  return Math.min(1, distance / maxLen);
}

/**
 * Compare two pitch contours and return similarity score (0-100).
 * Uses DTW alignment + cosine similarity.
 */
export function comparePitchContours(
  reference: PitchContour,
  user: PitchContour
): number {
  // Handle empty contours
  if (reference.frequencies.length === 0 || user.frequencies.length === 0) {
    return 0;
  }
  
  // Align contours using DTW
  const { alignedRef, alignedUser } = alignPitchContours(reference, user);
  
  // Calculate cosine similarity on aligned contours
  const similarity = cosineSimilarity(alignedRef, alignedUser);
  
  // Convert to 0-100 scale
  return Math.round(Math.max(0, similarity) * 100);
}

