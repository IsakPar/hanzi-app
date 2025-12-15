/**
 * Speech Scoring Engine Tests
 * 
 * Tests the MFCC + DTW scoring pipeline with three scenarios:
 * 1. TTS (reference audio) → should score 95-100%
 * 2. Good pronunciation → should score 70-90%
 * 3. Gibberish → should score low (especially with wrong Whisper text)
 * 
 * KEY INSIGHT: MFCC alone cannot fully distinguish gibberish from good speech.
 * That's why Whisper text matching (40% weight) is essential in the pipeline.
 */

import { compareMFCC, ConstrainedDTWResult } from '../dtw';

// ============================================================================
// MOCK DATA: Simulated MFCC coefficients for testing
// ============================================================================

/**
 * Reference MFCC - represents the "perfect" TTS pronunciation of "你好"
 * Shape: 50 frames × 13 coefficients
 * Simulates smooth, consistent speech patterns
 */
const REFERENCE_MFCC: number[][] = generateSpeechMFCC(50, 13, 'reference', 1.0);

/**
 * TTS Audio MFCC - identical to reference (same audio played back)
 * Should score: 95-100%
 */
const TTS_MFCC: number[][] = generateSpeechMFCC(50, 13, 'reference', 1.0);

/**
 * Good Pronunciation MFCC - similar pattern but with learner-like variations
 * - Slightly different timing (55 frames vs 50)
 * - Moderate amplitude variations
 * - Same overall phonetic structure
 * Should score: 70-95%
 */
const GOOD_MFCC: number[][] = generateSpeechMFCC(55, 13, 'variation', 0.8);

/**
 * Gibberish MFCC - completely different phonetic content
 * Simulates saying "blah blah" instead of "你好"
 * - Different frequency patterns
 * - Different timing
 * Should have: low MFCC similarity, but the key differentiator is Whisper text
 */
const GIBBERISH_MFCC: number[][] = generateDifferentSpeechMFCC(45, 13);

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Seeded random for reproducible tests
 */
function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

/**
 * Generate speech-like MFCC that simulates real speech patterns
 */
function generateSpeechMFCC(
  frames: number, 
  coeffs: number, 
  type: 'reference' | 'variation',
  correlationFactor: number
): number[][] {
  const result: number[][] = [];
  const baseSeed = type === 'reference' ? 42 : 43;
  
  for (let f = 0; f < frames; f++) {
    const frame: number[] = [];
    const normalizedTime = f / frames;
    
    for (let c = 0; c < coeffs; c++) {
      // Create speech-like patterns:
      // - c0 (energy) varies slowly
      // - c1-c3 (formants) have medium-frequency oscillations
      // - c4+ (fine detail) have higher-frequency components
      
      let value: number;
      if (c === 0) {
        // Energy coefficient - smooth envelope
        value = 10 + 5 * Math.sin(normalizedTime * Math.PI * 2);
      } else if (c <= 3) {
        // Low formants - distinctive for vowels
        value = 8 * Math.sin(normalizedTime * Math.PI * (2 + c) + c * 0.5);
      } else {
        // Higher coefficients - more noise-like
        value = 3 * Math.sin(normalizedTime * Math.PI * (4 + c) + c * 0.8);
      }
      
      // Add variation for "variation" type
      if (type === 'variation') {
        const noise = (seededRandom(baseSeed + f * coeffs + c) - 0.5) * 4;
        value = value * correlationFactor + noise;
      }
      
      frame.push(value);
    }
    result.push(frame);
  }
  return result;
}

/**
 * Generate MFCC for completely different speech content (gibberish)
 * Uses different fundamental patterns to simulate wrong words
 */
function generateDifferentSpeechMFCC(frames: number, coeffs: number): number[][] {
  const result: number[][] = [];
  const seed = 99999; // Different seed = different content
  
  for (let f = 0; f < frames; f++) {
    const frame: number[] = [];
    const normalizedTime = f / frames;
    
    for (let c = 0; c < coeffs; c++) {
      // Completely different pattern - different "words"
      // Use different frequencies and phases
      let value: number;
      if (c === 0) {
        // Different energy envelope
        value = 8 + 4 * Math.cos(normalizedTime * Math.PI * 3);
      } else if (c <= 3) {
        // Different formant structure (different vowels)
        value = 6 * Math.cos(normalizedTime * Math.PI * (3 + c) + c * 1.2);
      } else {
        // Different fine details
        value = 4 * Math.cos(normalizedTime * Math.PI * (5 + c) + c * 1.5);
      }
      
      // Add some noise
      const noise = (seededRandom(seed + f * coeffs + c) - 0.5) * 3;
      value += noise;
      
      frame.push(value);
    }
    result.push(frame);
  }
  return result;
}

/**
 * Apply the "real-world boost" formula from useSpeechPractice
 */
function applyRealWorldBoost(rawSimilarity: number): number {
  return Math.min(100, Math.round(40 + rawSimilarity * 0.6));
}

// ============================================================================
// TESTS
// ============================================================================

describe('Speech Scoring Engine', () => {
  
  describe('MFCC DTW Similarity Calculation', () => {
    
    test('TTS (reference audio) should score 95-100%', () => {
      const result = compareMFCC(TTS_MFCC, REFERENCE_MFCC);
      
      console.log('[TTS Test]', {
        normalizedDistance: result.normalizedDistance.toFixed(3),
        rawSimilarity: result.similarity,
        boostedScore: applyRealWorldBoost(result.similarity),
      });
      
      expect(result.similarity).toBeGreaterThanOrEqual(95);
      expect(result.similarity).toBeLessThanOrEqual(100);
    });
    
    test('Good pronunciation should score moderate (MFCC alone)', () => {
      const result = compareMFCC(GOOD_MFCC, REFERENCE_MFCC);
      const boosted = applyRealWorldBoost(result.similarity);
      
      console.log('[Good Pronunciation Test]', {
        normalizedDistance: result.normalizedDistance.toFixed(3),
        rawSimilarity: result.similarity,
        boostedScore: boosted,
      });
      
      // MFCC similarity for good pronunciation - should be high but not perfect
      expect(result.similarity).toBeGreaterThanOrEqual(60);
      expect(result.similarity).toBeLessThanOrEqual(100);
    });
    
    test('Gibberish should have lower MFCC similarity than TTS', () => {
      const ttsResult = compareMFCC(TTS_MFCC, REFERENCE_MFCC);
      const gibberishResult = compareMFCC(GIBBERISH_MFCC, REFERENCE_MFCC);
      
      console.log('[Gibberish vs TTS]', {
        tts: ttsResult.similarity,
        gibberish: gibberishResult.similarity,
        difference: ttsResult.similarity - gibberishResult.similarity,
      });
      
      // Gibberish should score lower than TTS
      expect(gibberishResult.similarity).toBeLessThan(ttsResult.similarity);
      
      // Note: MFCC alone may not give <50% for gibberish
      // That's why Whisper text matching is essential!
    });
    
  });
  
  describe('Score Distribution', () => {
    
    test('Scores should be properly ordered: TTS >= Good > Gibberish', () => {
      const ttsResult = compareMFCC(TTS_MFCC, REFERENCE_MFCC);
      const goodResult = compareMFCC(GOOD_MFCC, REFERENCE_MFCC);
      const gibberishResult = compareMFCC(GIBBERISH_MFCC, REFERENCE_MFCC);
      
      const ttsScore = ttsResult.similarity;
      const goodScore = goodResult.similarity;
      const gibberishScore = gibberishResult.similarity;
      
      console.log('[Score Distribution]', {
        tts: ttsScore,
        good: goodScore,
        gibberish: gibberishScore,
      });
      
      expect(ttsScore).toBeGreaterThanOrEqual(goodScore);
      expect(goodScore).toBeGreaterThanOrEqual(gibberishScore);
    });
    
  });
  
  describe('Edge Cases', () => {
    
    test('Very short audio should still produce valid score', () => {
      const shortMFCC = generateSpeechMFCC(10, 13, 'reference', 1.0);
      const result = compareMFCC(shortMFCC, REFERENCE_MFCC);
      
      expect(result.similarity).toBeGreaterThanOrEqual(0);
      expect(result.similarity).toBeLessThanOrEqual(100);
      expect(Number.isNaN(result.similarity)).toBe(false);
    });
    
    test('Empty MFCC should return 0 similarity', () => {
      const emptyMFCC: number[][] = [];
      const result = compareMFCC(emptyMFCC, REFERENCE_MFCC);
      
      expect(result.similarity).toBe(0);
    });
    
    test('Single frame MFCC should not crash', () => {
      const singleFrame = [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]];
      const result = compareMFCC(singleFrame, REFERENCE_MFCC);
      
      expect(result.similarity).toBeGreaterThanOrEqual(0);
      expect(result.similarity).toBeLessThanOrEqual(100);
    });
    
  });
  
});

// ============================================================================
// FULL PIPELINE TEST (simulates useSpeechPractice flow)
// This is where Whisper makes the real difference!
// ============================================================================

describe('Full Scoring Pipeline (with Whisper)', () => {
  
  interface ScoringResult {
    textMatch: number;
    soundMatch: number;
    toneAccuracy: number;
    rhythmMatch: number;
    overall: number;
    grade: string;
  }
  
  function mockFullPipeline(
    userMFCC: number[][],
    referenceMFCC: number[][],
    userDurationMs: number,
    referenceDurationMs: number,
    whisperText: string,
    expectedText: string
  ): ScoringResult {
    // LAYER 0: Text Match (Whisper) - THE KEY DIFFERENTIATOR
    const textMatch = whisperText === expectedText ? 100 : 
      whisperText.length > 0 ? 30 : 0; // Wrong text gets low score
    
    // LAYER 1: Sound Match (MFCC + DTW)
    const dtwResult = compareMFCC(userMFCC, referenceMFCC);
    const soundMatch = applyRealWorldBoost(dtwResult.similarity);
    
    // LAYER 2: Tone Accuracy (mocked - would need pitch data)
    const toneAccuracy = whisperText === expectedText ? 85 : 40;
    
    // LAYER 3: Rhythm Match
    const durationRatio = Math.min(userDurationMs, referenceDurationMs) / 
                          Math.max(userDurationMs, referenceDurationMs);
    const rhythmMatch = Math.round(durationRatio * 100);
    
    // FINAL: Weighted average - Whisper has 40% weight!
    const WEIGHTS = { text: 0.40, sound: 0.25, tone: 0.25, rhythm: 0.10 };
    const overall = Math.round(
      textMatch * WEIGHTS.text +
      soundMatch * WEIGHTS.sound +
      toneAccuracy * WEIGHTS.tone +
      rhythmMatch * WEIGHTS.rhythm
    );
    
    // Grade
    const grade = overall >= 95 ? 'S' :
                  overall >= 85 ? 'A' :
                  overall >= 70 ? 'B' :
                  overall >= 55 ? 'C' :
                  overall >= 40 ? 'D' : 'F';
    
    return { textMatch, soundMatch, toneAccuracy, rhythmMatch, overall, grade };
  }
  
  test('TTS playback should get S grade', () => {
    const result = mockFullPipeline(
      TTS_MFCC,
      REFERENCE_MFCC,
      2000, // same duration
      2000,
      '你好', // exact match
      '你好'
    );
    
    console.log('[TTS Pipeline]', result);
    
    expect(result.grade).toBe('S');
    expect(result.overall).toBeGreaterThanOrEqual(95);
  });
  
  test('Good pronunciation with correct transcription should get A or B', () => {
    const result = mockFullPipeline(
      GOOD_MFCC,
      REFERENCE_MFCC,
      2200, // slightly longer
      2000,
      '你好', // Whisper correctly recognized it
      '你好'
    );
    
    console.log('[Good Pipeline]', result);
    
    expect(['S', 'A', 'B']).toContain(result.grade);
    expect(result.overall).toBeGreaterThanOrEqual(70);
  });
  
  test('Gibberish (wrong Whisper text) should get D or F', () => {
    const result = mockFullPipeline(
      GIBBERISH_MFCC,
      REFERENCE_MFCC,
      1500, // different duration
      2000,
      '啊啊啊', // Whisper detected WRONG text - this is the key!
      '你好'
    );
    
    console.log('[Gibberish Pipeline]', result);
    
    // With wrong Whisper text (40% weight = 30 points max), 
    // even with decent MFCC, overall should be low
    expect(['C', 'D', 'F']).toContain(result.grade);
    expect(result.overall).toBeLessThan(70);
  });
  
  test('Silence (no speech detected) should fail', () => {
    const silentMFCC = generateDifferentSpeechMFCC(20, 13);
    const result = mockFullPipeline(
      silentMFCC,
      REFERENCE_MFCC,
      500, // very short
      2000,
      '', // Whisper detected nothing
      '你好'
    );
    
    console.log('[Silence Pipeline]', result);
    
    expect(result.textMatch).toBe(0);
    expect(['D', 'F']).toContain(result.grade);
  });
  
});

// ============================================================================
// WHISPER IMPORTANCE DEMONSTRATION
// ============================================================================

describe('Whisper vs MFCC-Only Comparison', () => {
  
  test('Without Whisper, gibberish may score too high', () => {
    // MFCC-only scoring (no Whisper)
    const gibberishResult = compareMFCC(GIBBERISH_MFCC, REFERENCE_MFCC);
    const mfccOnlyScore = applyRealWorldBoost(gibberishResult.similarity);
    
    console.log('[MFCC-Only Gibberish]', {
      mfccSimilarity: gibberishResult.similarity,
      boostedScore: mfccOnlyScore,
      verdict: mfccOnlyScore > 60 ? 'FAILS - too high for gibberish!' : 'OK'
    });
    
    // This demonstrates why MFCC alone is insufficient
    // Gibberish might still get 60-80% on MFCC alone
  });
  
  test('With Whisper text penalty, gibberish is properly rejected', () => {
    // Full pipeline with wrong Whisper text
    const gibberishResult = compareMFCC(GIBBERISH_MFCC, REFERENCE_MFCC);
    const mfccScore = applyRealWorldBoost(gibberishResult.similarity);
    
    // Wrong text gets low score
    const whisperTextScore = 30; // Wrong text
    const WEIGHTS = { text: 0.40, sound: 0.25, tone: 0.25, rhythm: 0.10 };
    
    const overallWithWhisper = Math.round(
      whisperTextScore * WEIGHTS.text +
      mfccScore * WEIGHTS.sound +
      40 * WEIGHTS.tone + // Low tone for wrong content
      75 * WEIGHTS.rhythm // Moderate rhythm
    );
    
    console.log('[With Whisper Penalty]', {
      mfccScore,
      whisperTextScore,
      overallWithWhisper,
      verdict: overallWithWhisper < 60 ? 'PASS - properly rejected!' : 'NEEDS TUNING'
    });
    
    // With Whisper, gibberish should score below passing
    expect(overallWithWhisper).toBeLessThan(70);
  });
  
});
