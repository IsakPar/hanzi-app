/**
 * Offline Tone Scorer
 * 
 * Pure pitch-based Mandarin tone scoring. No ML, no STT, no network.
 * Based on the PRD: deterministic, offline, fast.
 * 
 * This matches the HelloChinese approach:
 * - Assumes user is attempting the correct word (they see it, hear it, speak it)
 * - Only scores if the tones are correct
 * - Simple pass/fail with one actionable feedback
 */

import { extractPitchContour, cleanPitchContour } from './pitch-detector';
import { classifyTone, tonesAreClose } from './tone-classifier';
import { preprocessAudio, detectVoiceActivity, TARGET_SAMPLE_RATE } from './audio-analysis';
import { decodeWavFile } from './wav-decoder';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface ToneScoringResult {
  /** Overall word score (0-1) */
  finalScore: number;
  
  /** Score per syllable (0-1 each) */
  perSyllableScores: number[];
  
  /** Detected tones per syllable */
  detectedTones: number[];
  
  /** Expected tones per syllable */
  expectedTones: number[];
  
  /** Did user pass? */
  passed: boolean;
  
  /** Feedback key for the worst syllable */
  feedbackKey: string;
  
  /** Human-readable feedback message */
  feedbackMessage: string;
  
  /** Index of the worst syllable (for highlighting) */
  worstSyllableIndex: number;
}

export interface WordMetadata {
  /** Chinese characters */
  hanzi: string;
  
  /** Pinyin with tone numbers, e.g., "ni3 hao3" */
  pinyin: string;
  
  /** Individual syllables */
  syllables: string[];
  
  /** Tone number for each syllable (1-4, 5 for neutral) */
  tones: number[];
}

// ═══════════════════════════════════════════════════════════════════════════
// TONE TEMPLATES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Tone shape expectations (normalized pitch contours)
 * 
 * Tone 1 (flat/high): Low variance, high mean
 * Tone 2 (rising): Positive slope
 * Tone 3 (dip): Negative then positive (or just low)
 * Tone 4 (falling): Negative slope
 * Tone 5 (neutral): Very short, any shape
 */
interface ToneExpectation {
  slopeRange: [number, number];      // Expected slope direction
  varianceMax: number;               // Max variance (for tone 1)
  curvatureRange?: [number, number]; // For tone 3 dip detection
}

const TONE_EXPECTATIONS: Record<number, ToneExpectation> = {
  1: { slopeRange: [-0.15, 0.15], varianceMax: 0.25 },      // Flat
  2: { slopeRange: [0.2, 1.5], varianceMax: 0.8 },          // Rising
  3: { slopeRange: [-0.5, 0.5], varianceMax: 1.0, curvatureRange: [-1.5, -0.1] }, // Dip
  4: { slopeRange: [-1.5, -0.2], varianceMax: 0.8 },        // Falling
  5: { slopeRange: [-1.0, 1.0], varianceMax: 1.5 },         // Neutral (lenient)
};

// ═══════════════════════════════════════════════════════════════════════════
// PASS THRESHOLDS (from PRD)
// ═══════════════════════════════════════════════════════════════════════════

const PASS_THRESHOLDS: Record<number, number> = {
  1: 0.70,  // Single syllable
  2: 0.68,  // Two syllables
  3: 0.65,  // Three syllables
};

// ═══════════════════════════════════════════════════════════════════════════
// FEEDBACK MESSAGES
// ═══════════════════════════════════════════════════════════════════════════

const FEEDBACK_MESSAGES: Record<string, string> = {
  'tone1_slope': "Keep it flatter (Tone 1).",
  'tone1_variance': "Keep your pitch more steady (Tone 1).",
  'tone2_slope': "Let your pitch rise more (Tone 2).",
  'tone3_dip': "Go lower first, then recover (Tone 3).",
  'tone3_low': "Start lower (Tone 3).",
  'tone4_slope': "Drop more sharply (Tone 4).",
  'too_short': "Speak a bit longer.",
  'clipping': "Speak a bit softer - audio clipped.",
  'no_voice': "I didn't hear anything. Try again.",
  'good': "Great job! 👍",
};

// ═══════════════════════════════════════════════════════════════════════════
// MAIN SCORING FUNCTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Score a recorded word against expected tones.
 * 
 * @param audioPath - Path to the WAV recording
 * @param metadata - Word metadata with expected tones
 * @returns Scoring result with pass/fail and feedback
 */
export async function scoreWord(
  audioPath: string,
  metadata: WordMetadata
): Promise<ToneScoringResult> {
  const { tones } = metadata;
  const syllableCount = tones.length;
  
  console.log('[ToneScorer] Scoring word:', metadata.hanzi, 'expected tones:', tones);
  
  try {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Decode and preprocess audio
    // ═══════════════════════════════════════════════════════════════════════
    
    const wavData = await decodeWavFile(audioPath);
    if (!wavData || !wavData.samples || wavData.samples.length === 0) {
      console.log('[ToneScorer] No audio data from WAV decoder');
      return createFailResult(tones, 'no_voice', -1);
    }
    
    console.log('[ToneScorer] WAV decoded:', { 
      samples: wavData.samples.length, 
      sampleRate: wavData.sampleRate 
    });
    
    // Preprocess (resample, normalize, trim silence)
    const preprocessed = preprocessAudio(wavData.samples, wavData.sampleRate);
    
    if (!preprocessed || !preprocessed.samples || !preprocessed.vad) {
      console.log('[ToneScorer] Preprocessing failed');
      return createFailResult(tones, 'no_voice', -1);
    }
    
    console.log('[ToneScorer] Preprocessed:', {
      samples: preprocessed.samples.length,
      voicedRatio: preprocessed.vad.voicedRatio,
      clipping: preprocessed.vad.clipping,
    });
    
    // Check for clipping
    if (preprocessed.vad.clipping) {
      return createFailResult(tones, 'clipping', -1);
    }
    
    // Check for too short
    const durationMs = (preprocessed.samples.length / TARGET_SAMPLE_RATE) * 1000;
    if (durationMs < 200) {
      return createFailResult(tones, 'too_short', -1);
    }
    
    // Check for voice activity
    if (preprocessed.vad.voicedRatio < 0.2) {
      return createFailResult(tones, 'no_voice', -1);
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Extract pitch contour
    // ═══════════════════════════════════════════════════════════════════════
    
    const rawPitch = extractPitchContour(preprocessed.samples, TARGET_SAMPLE_RATE);
    
    if (!rawPitch || !rawPitch.frequencies) {
      console.log('[ToneScorer] Pitch extraction failed');
      return createFailResult(tones, 'no_voice', -1);
    }
    
    const pitch = cleanPitchContour(rawPitch);
    
    if (!pitch || !pitch.frequencies || pitch.frequencies.length < 5) {
      console.log('[ToneScorer] Not enough pitch data:', pitch?.frequencies?.length || 0);
      return createFailResult(tones, 'no_voice', -1);
    }
    
    console.log('[ToneScorer] Pitch extracted:', {
      frames: pitch.frequencies.length,
      voiced: pitch.voiced?.filter(v => v).length || 0,
    });
    
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Segment into syllables
    // ═══════════════════════════════════════════════════════════════════════
    
    const syllableRanges = segmentSyllables(
      preprocessed.samples,
      syllableCount,
      pitch.times || []
    );
    
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Score each syllable
    // ═══════════════════════════════════════════════════════════════════════
    
    const perSyllableScores: number[] = [];
    const detectedTones: number[] = [];
    let worstScore = 1.0;
    let worstIndex = 0;
    let worstFeedback = 'good';
    
    for (let i = 0; i < syllableCount; i++) {
      const range = syllableRanges[i];
      const expectedTone = tones[i];
      
      // Extract pitch for this syllable
      const syllablePitch = extractSyllablePitch(pitch, range.startMs, range.endMs);
      
      // Score this syllable
      const { score, detectedTone, feedbackKey } = scoreSyllableTone(
        syllablePitch,
        expectedTone
      );
      
      perSyllableScores.push(score);
      detectedTones.push(detectedTone);
      
      if (score < worstScore) {
        worstScore = score;
        worstIndex = i;
        worstFeedback = feedbackKey;
      }
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: Calculate final score and pass/fail
    // ═══════════════════════════════════════════════════════════════════════
    
    const finalScore = perSyllableScores.reduce((a, b) => a + b, 0) / syllableCount;
    const passThreshold = PASS_THRESHOLDS[syllableCount] || 0.65;
    const passed = finalScore >= passThreshold;
    
    console.log('[ToneScorer] Result:', {
      finalScore: finalScore.toFixed(2),
      perSyllableScores: perSyllableScores.map(s => s.toFixed(2)),
      expectedTones: tones,
      detectedTones,
      passed,
    });
    
    return {
      finalScore,
      perSyllableScores,
      detectedTones,
      expectedTones: tones,
      passed,
      feedbackKey: passed ? 'good' : worstFeedback,
      feedbackMessage: FEEDBACK_MESSAGES[passed ? 'good' : worstFeedback] || FEEDBACK_MESSAGES['good'],
      worstSyllableIndex: worstIndex,
    };
    
  } catch (error) {
    console.error('[ToneScorer] Error:', error);
    return createFailResult(tones, 'no_voice', -1);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SYLLABLE SEGMENTATION
// ═══════════════════════════════════════════════════════════════════════════

interface SyllableRange {
  startMs: number;
  endMs: number;
}

/**
 * Segment audio into N syllables using energy valleys.
 * Falls back to equal-duration split if valleys aren't clear.
 */
function segmentSyllables(
  samples: Float32Array,
  syllableCount: number,
  pitchTimestamps: number[]
): SyllableRange[] {
  if (syllableCount <= 0) return [];
  if (syllableCount === 1) {
    const durationMs = (samples.length / TARGET_SAMPLE_RATE) * 1000;
    return [{ startMs: 0, endMs: durationMs }];
  }
  
  const durationMs = (samples.length / TARGET_SAMPLE_RATE) * 1000;
  
  // Compute energy envelope
  const frameSize = Math.floor(TARGET_SAMPLE_RATE * 0.025); // 25ms frames
  const hopSize = Math.floor(TARGET_SAMPLE_RATE * 0.010);   // 10ms hop
  const energyEnvelope: number[] = [];
  
  for (let i = 0; i < samples.length - frameSize; i += hopSize) {
    let energy = 0;
    for (let j = 0; j < frameSize; j++) {
      energy += samples[i + j] * samples[i + j];
    }
    energyEnvelope.push(Math.sqrt(energy / frameSize));
  }
  
  // Find valleys (local minima in energy)
  const valleys: number[] = [];
  const minValleyDistance = Math.floor(energyEnvelope.length / (syllableCount + 1));
  
  for (let i = minValleyDistance; i < energyEnvelope.length - minValleyDistance; i++) {
    // Check if local minimum
    const window = 5;
    let isMinimum = true;
    for (let j = -window; j <= window; j++) {
      if (j !== 0 && energyEnvelope[i + j] < energyEnvelope[i]) {
        isMinimum = false;
        break;
      }
    }
    if (isMinimum) {
      valleys.push(i);
    }
  }
  
  // Select N-1 best valleys
  const sortedValleys = valleys.sort((a, b) => energyEnvelope[a] - energyEnvelope[b]);
  const selectedValleys = sortedValleys.slice(0, syllableCount - 1).sort((a, b) => a - b);
  
  // Convert to time ranges
  const ranges: SyllableRange[] = [];
  const msPerFrame = 10; // 10ms hop
  
  if (selectedValleys.length === syllableCount - 1) {
    // Use found valleys
    let prevEnd = 0;
    for (const valley of selectedValleys) {
      const valleyMs = valley * msPerFrame;
      ranges.push({ startMs: prevEnd, endMs: valleyMs });
      prevEnd = valleyMs;
    }
    ranges.push({ startMs: prevEnd, endMs: durationMs });
  } else {
    // Fallback: equal-duration split
    const syllableDuration = durationMs / syllableCount;
    for (let i = 0; i < syllableCount; i++) {
      ranges.push({
        startMs: i * syllableDuration,
        endMs: (i + 1) * syllableDuration,
      });
    }
  }
  
  return ranges;
}

/**
 * Extract pitch values for a syllable time range.
 * PitchContour uses 'times' (in ms) not 'timestamps'
 */
function extractSyllablePitch(
  pitch: { frequencies: number[]; times?: number[]; confidence?: number[] },
  startMs: number,
  endMs: number
): number[] {
  const result: number[] = [];
  
  if (!pitch.frequencies || pitch.frequencies.length === 0) {
    return result;
  }
  
  // If no times array, create based on frame rate (10ms hop)
  const times = pitch.times || pitch.frequencies.map((_, i) => i * 10); // Already in ms
  
  for (let i = 0; i < pitch.frequencies.length; i++) {
    const timeMs = times[i];
    // frequency > 0 means voiced frame
    if (timeMs >= startMs && timeMs <= endMs && pitch.frequencies[i] > 0) {
      result.push(pitch.frequencies[i]);
    }
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════
// PER-SYLLABLE TONE SCORING
// ═══════════════════════════════════════════════════════════════════════════

interface SyllableScoreResult {
  score: number;
  detectedTone: number;
  feedbackKey: string;
}

/**
 * Score a single syllable's tone against expected.
 */
function scoreSyllableTone(
  pitchValues: number[],
  expectedTone: number
): SyllableScoreResult {
  if (pitchValues.length < 3) {
    return { score: 0.3, detectedTone: 0, feedbackKey: 'too_short' };
  }
  
  // Normalize pitch (mean-center and scale to 0-1 range)
  const normalized = normalizePitch(pitchValues);
  
  // Calculate features
  const slope = calculateSlope(normalized);
  const variance = calculateVariance(normalized);
  const curvature = calculateCurvature(normalized);
  
  // Detect what tone the user actually produced
  const detectedTone = detectToneFromFeatures(slope, variance, curvature);
  
  // Score based on expected tone
  const expectation = TONE_EXPECTATIONS[expectedTone] || TONE_EXPECTATIONS[5];
  let score = 0;
  let feedbackKey = 'good';
  
  switch (expectedTone) {
    case 1: // Flat - check slope and variance
      const slopeScore1 = scoreInRange(slope, expectation.slopeRange);
      const varianceScore1 = variance < expectation.varianceMax ? 1 : 0.5;
      score = slopeScore1 * 0.5 + varianceScore1 * 0.5;
      if (score < 0.7) {
        feedbackKey = Math.abs(slope) > 0.15 ? 'tone1_slope' : 'tone1_variance';
      }
      break;
      
    case 2: // Rising - check positive slope
      score = scoreInRange(slope, expectation.slopeRange);
      if (score < 0.7) feedbackKey = 'tone2_slope';
      break;
      
    case 3: // Dip - check for low point or U-shape
      const curvatureScore = expectation.curvatureRange 
        ? scoreInRange(curvature, expectation.curvatureRange) 
        : 0.5;
      const isLow = normalized[Math.floor(normalized.length / 2)] < 0.3;
      score = curvatureScore * 0.6 + (isLow ? 0.4 : 0.2);
      if (score < 0.7) feedbackKey = curvature > -0.1 ? 'tone3_dip' : 'tone3_low';
      break;
      
    case 4: // Falling - check negative slope
      score = scoreInRange(slope, expectation.slopeRange);
      if (score < 0.7) feedbackKey = 'tone4_slope';
      break;
      
    case 5: // Neutral - very lenient
      score = 0.85;
      break;
      
    default:
      score = 0.5;
  }
  
  // Bonus for matching detected tone
  if (detectedTone === expectedTone) {
    score = Math.min(1, score + 0.1);
  }
  
  // Handle tone sandhi (3-3 → 2-3)
  if (expectedTone === 2 && detectedTone === 3) {
    // User might be doing tone sandhi - accept it
    score = Math.max(score, 0.7);
  }
  
  return { score, detectedTone, feedbackKey };
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Normalize pitch values to 0-1 range.
 */
function normalizePitch(values: number[]): number[] {
  if (values.length === 0) return [];
  
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  
  return values.map(v => (v - min) / range);
}

/**
 * Calculate slope (linear regression).
 */
function calculateSlope(normalized: number[]): number {
  const n = normalized.length;
  if (n < 2) return 0;
  
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += normalized[i];
    sumXY += i * normalized[i];
    sumX2 += i * i;
  }
  
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  return slope * n; // Scale by length for comparable values
}

/**
 * Calculate variance.
 */
function calculateVariance(normalized: number[]): number {
  const n = normalized.length;
  if (n < 2) return 0;
  
  const mean = normalized.reduce((a, b) => a + b, 0) / n;
  const variance = normalized.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n;
  return variance;
}

/**
 * Calculate curvature (second derivative approximation).
 * Negative curvature = dip (tone 3), positive = peak
 */
function calculateCurvature(normalized: number[]): number {
  const n = normalized.length;
  if (n < 3) return 0;
  
  // Simple curvature: compare middle to endpoints
  const startAvg = (normalized[0] + normalized[1]) / 2;
  const endAvg = (normalized[n - 1] + normalized[n - 2]) / 2;
  const middleIdx = Math.floor(n / 2);
  const middleAvg = (normalized[middleIdx - 1] + normalized[middleIdx] + normalized[middleIdx + 1]) / 3;
  
  const expectedMiddle = (startAvg + endAvg) / 2;
  return middleAvg - expectedMiddle; // Negative = dip
}

/**
 * Score how well a value falls in a range.
 */
function scoreInRange(value: number, range: [number, number]): number {
  const [min, max] = range;
  if (value >= min && value <= max) {
    return 1;
  }
  // Gradual falloff outside range
  const distance = value < min ? min - value : value - max;
  return Math.max(0, 1 - distance * 2);
}

/**
 * Detect which tone the user produced based on features.
 */
function detectToneFromFeatures(
  slope: number,
  variance: number,
  curvature: number
): number {
  // Simple heuristic detection
  if (variance < 0.15 && Math.abs(slope) < 0.2) return 1; // Flat
  if (slope > 0.3) return 2; // Rising
  if (slope < -0.3) return 4; // Falling
  if (curvature < -0.15) return 3; // Dip
  return 5; // Neutral / unclear
}

/**
 * Create a fail result.
 */
function createFailResult(
  tones: number[],
  feedbackKey: string,
  worstIndex: number
): ToneScoringResult {
  return {
    finalScore: 0,
    perSyllableScores: tones.map(() => 0),
    detectedTones: tones.map(() => 0),
    expectedTones: tones,
    passed: false,
    feedbackKey,
    feedbackMessage: FEEDBACK_MESSAGES[feedbackKey] || FEEDBACK_MESSAGES['no_voice'],
    worstSyllableIndex: worstIndex,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CONVENIENCE FUNCTION FOR SEGMENTS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Pinyin diacritic to tone mapping.
 * Covers all standard pinyin vowels with tone marks.
 */
const TONE_DIACRITICS: Record<string, number> = {
  // Tone 1 (flat)
  'ā': 1, 'ē': 1, 'ī': 1, 'ō': 1, 'ū': 1, 'ǖ': 1,
  // Tone 2 (rising)
  'á': 2, 'é': 2, 'í': 2, 'ó': 2, 'ú': 2, 'ǘ': 2,
  // Tone 3 (dip)
  'ǎ': 3, 'ě': 3, 'ǐ': 3, 'ǒ': 3, 'ǔ': 3, 'ǚ': 3,
  // Tone 4 (falling)
  'à': 4, 'è': 4, 'ì': 4, 'ò': 4, 'ù': 4, 'ǜ': 4,
};

/**
 * Extract tone number from pinyin string.
 * Handles both diacritics (wǒ) and numbers (wo3).
 */
function extractToneFromPinyin(pinyin: string): number {
  if (!pinyin) return 5;
  
  // First check if it ends with a number (wo3 format)
  const lastChar = pinyin.slice(-1);
  const toneNum = parseInt(lastChar, 10);
  if (!isNaN(toneNum) && toneNum >= 1 && toneNum <= 5) {
    return toneNum;
  }
  
  // Check for diacritics
  for (const char of pinyin) {
    if (TONE_DIACRITICS[char]) {
      return TONE_DIACRITICS[char];
    }
  }
  
  // Default to neutral tone
  return 5;
}

/**
 * Extract tones from SpeechSegment data.
 */
export function extractTonesFromSegments(
  segments: Array<{ word: string; pinyin: string; tones?: number[] }>
): WordMetadata {
  const hanzi = segments.map(s => s.word).join('');
  const pinyin = segments.map(s => s.pinyin).join(' ');
  const syllables = segments.map(s => s.pinyin);
  
  // Extract tones from: tones array > pinyin diacritics > pinyin numbers
  const tones = segments.map(s => {
    // First priority: explicit tones array
    if (s.tones && s.tones.length > 0) {
      return s.tones[0];
    }
    // Second priority: extract from pinyin
    return extractToneFromPinyin(s.pinyin);
  });
  
  console.log('[ToneScorer] Extracted tones:', { hanzi, tones, fromPinyin: segments.map(s => s.pinyin) });
  
  return { hanzi, pinyin, syllables, tones };
}

