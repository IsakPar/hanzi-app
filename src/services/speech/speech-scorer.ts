/**
 * Speech Scoring Engine
 * 
 * Combines pitch detection, DTW alignment, and tone classification
 * to produce final scores for speech practice.
 */

import {
  SpeechContent,
  SpeechResult,
  ToneResult,
  PitchContour,
  ConfidenceLevel,
  DEFAULT_SPEECH_CONFIG,
} from '../../types/speech';

import {
  extractPitchContour,
  normalizePitchContour,
  smoothPitchContour,
  extractSegmentPitch,
  getContourConfidence,
} from './pitch-detector';

import { comparePitchContours } from './dtw';
import { classifyTone, getToneConfidence, tonesAreClose } from './tone-classifier';

/**
 * Score a single segment (word) of speech.
 */
function scoreSegment(
  referenceContour: PitchContour,
  userContour: PitchContour,
  expectedTone: number,
  segmentIndex: number,
  word: string,
  pinyin: string
): ToneResult {
  // Get confidence from user's recording
  const contourConfidence = getContourConfidence(userContour);
  
  // If we couldn't detect pitch reliably, mark as low confidence
  if (contourConfidence < DEFAULT_SPEECH_CONFIG.confidenceThreshold) {
    return {
      segmentIndex,
      word,
      pinyin,
      expectedTone,
      detectedTone: null,
      similarity: 0,
      isCorrect: false,
      confidence: 'low',
    };
  }
  
  // Normalize both contours for speaker-independent comparison
  const normalizedRef = normalizePitchContour(smoothPitchContour(referenceContour));
  const normalizedUser = normalizePitchContour(smoothPitchContour(userContour));
  
  // Compare pitch contours
  const similarity = comparePitchContours(normalizedRef, normalizedUser);
  
  // Classify the tone from user's pitch
  const detectedTone = classifyTone(normalizedUser);
  const toneConfidence = getToneConfidence(normalizedUser, detectedTone);
  
  // Determine if correct (lenient matching)
  const toneMatches = tonesAreClose(expectedTone, detectedTone);
  const similarityPasses = similarity >= DEFAULT_SPEECH_CONFIG.toneMatchThreshold * 100;
  const isCorrect = toneMatches || similarityPasses;
  
  // Overall confidence
  let confidence: ConfidenceLevel = 'high';
  if (contourConfidence < 0.7 || toneConfidence < 0.7) {
    confidence = 'medium';
  }
  if (contourConfidence < 0.5 || toneConfidence < 0.5) {
    confidence = 'low';
  }
  
  return {
    segmentIndex,
    word,
    pinyin,
    expectedTone,
    detectedTone,
    similarity,
    isCorrect,
    confidence,
  };
}

/**
 * Main scoring function.
 * Compares user recording against reference ElevenLabs audio.
 * 
 * @param content - The speech content being practiced
 * @param referenceAudioBuffer - Float32Array of reference audio
 * @param userAudioBuffer - Float32Array of user's recording
 * @param userAudioUri - URI to user's recorded file
 * @param recordingDuration - Duration of recording in ms
 */
export function scoreSpeech(
  content: SpeechContent,
  referenceAudioBuffer: Float32Array,
  userAudioBuffer: Float32Array,
  userAudioUri: string,
  recordingDuration: number
): SpeechResult {
  const config = DEFAULT_SPEECH_CONFIG;
  
  // Extract pitch contours from full audio
  const referencePitch = extractPitchContour(referenceAudioBuffer, config.sampleRate);
  const userPitch = extractPitchContour(userAudioBuffer, config.sampleRate);
  
  // Score each segment
  const toneResults: ToneResult[] = [];
  
  for (let i = 0; i < content.segments.length; i++) {
    const segment = content.segments[i];
    
    // Extract pitch for this segment's time range
    const refSegmentPitch = extractSegmentPitch(referencePitch, segment.startMs, segment.endMs);
    
    // Estimate user's segment timing (proportional to reference)
    const refDuration = content.audioDuration;
    const userDuration = recordingDuration;
    const ratio = userDuration / refDuration;
    
    const userStartMs = segment.startMs * ratio;
    const userEndMs = segment.endMs * ratio;
    const userSegmentPitch = extractSegmentPitch(userPitch, userStartMs, userEndMs);
    
    const result = scoreSegment(
      refSegmentPitch,
      userSegmentPitch,
      segment.actualTone,
      i,
      segment.word,
      segment.pinyin
    );
    
    toneResults.push(result);
  }
  
  // Calculate overall scores
  const validResults = toneResults.filter(r => r.confidence !== 'low');
  const lowConfidenceCount = toneResults.filter(r => r.confidence === 'low').length;
  
  // If too many segments have low confidence, soft fail
  if (lowConfidenceCount > toneResults.length * 0.3) {
    return {
      content,
      overallScore: 0,
      toneScore: 0,
      similarityScore: 0,
      toneResults,
      userAudioUri,
      timeMs: recordingDuration,
      confidence: 'low',
    };
  }
  
  // Calculate component scores
  const correctCount = validResults.filter(r => r.isCorrect).length;
  const toneScore = validResults.length > 0 
    ? Math.round((correctCount / validResults.length) * 100)
    : 0;
    
  const avgSimilarity = validResults.length > 0
    ? Math.round(validResults.reduce((sum, r) => sum + r.similarity, 0) / validResults.length)
    : 0;
  
  // Weighted overall score
  const overallScore = Math.round(
    toneScore * config.toneWeight +
    avgSimilarity * config.similarityWeight +
    50 * config.rhythmWeight  // Rhythm not implemented yet, use baseline
  );
  
  // Overall confidence
  const avgConfidence = validResults.filter(r => r.confidence === 'high').length / toneResults.length;
  const confidence: ConfidenceLevel = avgConfidence > 0.7 ? 'high' : avgConfidence > 0.4 ? 'medium' : 'low';
  
  return {
    content,
    overallScore,
    toneScore,
    similarityScore: avgSimilarity,
    toneResults,
    userAudioUri,
    timeMs: recordingDuration,
    confidence,
  };
}

/**
 * Get performance label based on score.
 */
export function getPerformanceLabel(score: number): string {
  if (score >= 90) return 'Excellent!';
  if (score >= 75) return 'Great job!';
  if (score >= 60) return 'Good work!';
  if (score >= 40) return 'Keep practicing!';
  return 'Nice try!';
}

/**
 * Generate tips based on results.
 */
export function generateTips(result: SpeechResult): string[] {
  const tips: string[] = [];
  
  // Find problem tones
  const wrongTones = result.toneResults.filter(r => !r.isCorrect && r.detectedTone !== null);
  
  if (wrongTones.length > 0) {
    const firstWrong = wrongTones[0];
    tips.push(
      `Pay attention to "${firstWrong.word}" (${firstWrong.pinyin}) - ` +
      `expected tone ${firstWrong.expectedTone}, heard tone ${firstWrong.detectedTone}`
    );
  }
  
  // Low confidence segments
  const lowConfidence = result.toneResults.filter(r => r.confidence === 'low');
  if (lowConfidence.length > 0) {
    tips.push('Try speaking more clearly and in a quieter environment');
  }
  
  // General tone tips
  const tone2Count = wrongTones.filter(r => r.expectedTone === 2).length;
  const tone3Count = wrongTones.filter(r => r.expectedTone === 3).length;
  
  if (tone2Count > 1) {
    tips.push('Practice rising tones (tone 2) - your pitch should go up');
  }
  if (tone3Count > 1) {
    tips.push('Practice dipping tones (tone 3) - start mid, dip low, then rise');
  }
  
  return tips.slice(0, 3);  // Max 3 tips
}

