/**
 * Chinese Tone Classifier
 * 
 * Classifies pitch contours into Chinese tones (1-4 + neutral).
 * Based on the shape of the pitch contour.
 */

import { PitchContour, TonePattern, TONE_PATTERNS } from '../../types/speech';

/**
 * Analyze the shape of a pitch contour.
 * Returns slope characteristics for tone classification.
 */
function analyzePitchShape(contour: PitchContour): {
  startLevel: number;
  endLevel: number;
  minLevel: number;
  maxLevel: number;
  minPosition: number;  // 0-1, where in the contour the minimum occurs
  slope: number;
  isFlat: boolean;
  hasLowDip: boolean;
} {
  const voiced = contour.frequencies.filter(f => f > 0);
  
  if (voiced.length < 3) {
    return {
      startLevel: 0.5,
      endLevel: 0.5,
      minLevel: 0.5,
      maxLevel: 0.5,
      minPosition: 0.5,
      slope: 0,
      isFlat: true,
      hasLowDip: false,
    };
  }
  
  // Get start and end (average of first/last few points for stability)
  const startPoints = voiced.slice(0, Math.min(3, Math.floor(voiced.length / 3)));
  const endPoints = voiced.slice(-Math.min(3, Math.floor(voiced.length / 3)));
  
  const startLevel = startPoints.reduce((a, b) => a + b, 0) / startPoints.length;
  const endLevel = endPoints.reduce((a, b) => a + b, 0) / endPoints.length;
  
  const minLevel = Math.min(...voiced);
  const maxLevel = Math.max(...voiced);
  const minIndex = voiced.indexOf(minLevel);
  const minPosition = minIndex / voiced.length;
  
  const range = maxLevel - minLevel;
  const slope = (endLevel - startLevel) / range || 0;
  
  const isFlat = range < 0.15;  // Less than 15% variation
  const hasLowDip = minPosition > 0.2 && minPosition < 0.7 && 
                    (startLevel - minLevel) > range * 0.3;
  
  return {
    startLevel,
    endLevel,
    minLevel,
    maxLevel,
    minPosition,
    slope,
    isFlat,
    hasLowDip,
  };
}

/**
 * Classify a normalized pitch contour into a Chinese tone.
 * 
 * Tone patterns:
 * - Tone 1: High and flat (―)
 * - Tone 2: Rising (／)
 * - Tone 3: Dipping then rising (∨)
 * - Tone 4: Falling (＼)
 * - Tone 0: Neutral (short, unstressed)
 * 
 * @param contour - Normalized pitch contour (values 0-1)
 * @returns Detected tone number (0-4)
 */
export function classifyTone(contour: PitchContour): number {
  const shape = analyzePitchShape(contour);
  
  // If very short or quiet, likely neutral tone
  const voicedCount = contour.frequencies.filter(f => f > 0).length;
  if (voicedCount < 5) {
    return 0;  // Neutral
  }
  
  // Flat contour = Tone 1
  if (shape.isFlat) {
    return 1;
  }
  
  // Has a dip in the middle = Tone 3
  if (shape.hasLowDip && shape.endLevel > shape.minLevel) {
    return 3;
  }
  
  // Rising = Tone 2
  if (shape.slope > 0.3 && shape.endLevel > shape.startLevel) {
    return 2;
  }
  
  // Falling = Tone 4
  if (shape.slope < -0.3 && shape.endLevel < shape.startLevel) {
    return 4;
  }
  
  // Ambiguous - make educated guess based on overall direction
  if (shape.endLevel > shape.startLevel * 1.1) {
    return 2;  // Slight rise → Tone 2
  } else if (shape.endLevel < shape.startLevel * 0.9) {
    return 4;  // Slight fall → Tone 4
  }
  
  // Default to Tone 1 (flat-ish)
  return 1;
}

/**
 * Get confidence score for tone classification.
 * Higher score = more certain about classification.
 */
export function getToneConfidence(contour: PitchContour, detectedTone: number): number {
  const shape = analyzePitchShape(contour);
  
  // Base confidence on how clearly the contour matches expected pattern
  switch (detectedTone) {
    case 1: // Should be flat
      return shape.isFlat ? 0.9 : 0.5;
      
    case 2: // Should be rising
      return shape.slope > 0.5 ? 0.9 : shape.slope > 0.3 ? 0.7 : 0.5;
      
    case 3: // Should have dip
      return shape.hasLowDip ? 0.9 : 0.5;
      
    case 4: // Should be falling
      return shape.slope < -0.5 ? 0.9 : shape.slope < -0.3 ? 0.7 : 0.5;
      
    case 0: // Neutral - short syllable
      return 0.7;
      
    default:
      return 0.5;
  }
}

/**
 * Get the expected pitch pattern description for a tone.
 */
export function getToneDescription(tone: number): string {
  switch (tone) {
    case 1: return 'High flat (—)';
    case 2: return 'Rising (/)';
    case 3: return 'Dipping (∨)';
    case 4: return 'Falling (\\)';
    case 0: return 'Neutral';
    default: return 'Unknown';
  }
}

/**
 * Check if two tones are "close enough" to be considered a match.
 * This helps with the notoriously difficult Tone 2 vs Tone 3 distinction.
 */
export function tonesAreClose(expected: number, detected: number): boolean {
  if (expected === detected) return true;
  
  // Tone 2 and Tone 3 are often confused - be lenient
  if ((expected === 2 && detected === 3) || (expected === 3 && detected === 2)) {
    return true;  // Consider this "close enough" for now
  }
  
  return false;
}

