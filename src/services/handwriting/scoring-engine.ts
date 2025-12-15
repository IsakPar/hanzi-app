/**
 * Scoring Engine
 * 
 * Calculates final scores from stroke analysis.
 * Generates encouraging tips - never fails the user.
 */

import type { 
  StrokeScore, 
  WritingResult, 
  PracticeMode,
  StrokeDirection 
} from '../../types/handwriting';

// ============================================
// Score Weights
// ============================================

const WEIGHTS = {
  order: 0.30,      // 30% for stroke order
  direction: 0.30,  // 30% for stroke direction
  accuracy: 0.40,   // 40% for path accuracy
};

// ============================================
// Tip Generation
// ============================================

const DIRECTION_NAMES: Record<StrokeDirection, string> = {
  'left': 'left',
  'right': 'right',
  'up': 'upward',
  'down': 'downward',
  'diagonal-dr': 'down-right',
  'diagonal-dl': 'down-left',
  'diagonal-ur': 'up-right',
  'diagonal-ul': 'up-left',
};

/**
 * Generate helpful, encouraging tips based on stroke analysis
 */
function generateTips(
  strokeScores: StrokeScore[],
  totalStrokes: number
): string[] {
  const tips: string[] = [];
  
  // Check for order issues
  const wrongOrder = strokeScores.filter(s => !s.orderCorrect && s.strokeIndex >= 0);
  if (wrongOrder.length > 0 && wrongOrder.length <= 2) {
    const first = wrongOrder[0];
    tips.push(`Tip: Stroke ${first.strokeIndex + 1} comes earlier in the sequence`);
  } else if (wrongOrder.length > 2) {
    tips.push(`Tip: Practice the stroke order - it helps with muscle memory! 💪`);
  }
  
  // Check for direction issues
  const wrongDirection = strokeScores.filter(s => !s.directionCorrect && s.strokeIndex >= 0);
  if (wrongDirection.length > 0 && wrongDirection.length <= 2) {
    const first = wrongDirection[0];
    if (first.expectedDirection) {
      tips.push(
        `Tip: Stroke ${first.strokeIndex + 1} goes ${DIRECTION_NAMES[first.expectedDirection]}`
      );
    }
  } else if (wrongDirection.length > 2) {
    tips.push(`Tip: Watch the stroke directions - they follow natural writing flow`);
  }
  
  // Check for accuracy issues
  const lowAccuracy = strokeScores.filter(s => s.accuracy < 50 && s.strokeIndex >= 0);
  if (lowAccuracy.length > 0) {
    tips.push(`Tip: Try to follow the character shape more closely`);
  }
  
  // Check for missing/extra strokes
  const missingStrokes = totalStrokes - strokeScores.filter(s => s.strokeIndex >= 0).length;
  if (missingStrokes > 0) {
    tips.push(`Tip: This character has ${totalStrokes} strokes - you drew ${strokeScores.length}`);
  }
  
  // Add encouragement if doing well
  if (tips.length === 0) {
    const avgAccuracy = strokeScores.reduce((sum, s) => sum + s.accuracy, 0) / strokeScores.length;
    if (avgAccuracy >= 90) {
      tips.push(`Excellent work! Your strokes are very accurate ✨`);
    } else if (avgAccuracy >= 70) {
      tips.push(`Great job! Keep practicing to perfect your strokes 💪`);
    } else {
      tips.push(`Good effort! Practice makes perfect 🎯`);
    }
  }
  
  return tips.slice(0, 3); // Max 3 tips
}

// ============================================
// Score Calculation
// ============================================

/**
 * Calculate the overall writing score
 */
export function calculateWritingScore(
  character: string,
  strokeScores: StrokeScore[],
  totalTemplateStrokes: number,
  practiceMode: PracticeMode,
  timeMs: number
): WritingResult {
  if (strokeScores.length === 0) {
    return {
      character,
      score: 0,
      strokeScores: [],
      orderScore: 0,
      directionScore: 0,
      accuracyScore: 0,
      perfectStrokes: 0,
      totalStrokes: totalTemplateStrokes,
      tips: ['Draw all the strokes to see your score!'],
      practiceMode,
      timeMs,
    };
  }
  
  // Calculate sub-scores
  const validScores = strokeScores.filter(s => s.strokeIndex >= 0);
  
  // Order score: percentage of strokes in correct order
  const orderCorrectCount = validScores.filter(s => s.orderCorrect).length;
  const orderScore = totalTemplateStrokes > 0 
    ? (orderCorrectCount / totalTemplateStrokes) * 100 
    : 0;
  
  // Direction score: percentage of strokes with correct direction
  const directionCorrectCount = validScores.filter(s => s.directionCorrect).length;
  const directionScore = totalTemplateStrokes > 0 
    ? (directionCorrectCount / totalTemplateStrokes) * 100 
    : 0;
  
  // Accuracy score: average accuracy of valid strokes
  const accuracySum = validScores.reduce((sum, s) => sum + s.accuracy, 0);
  const accuracyScore = validScores.length > 0 
    ? accuracySum / validScores.length 
    : 0;
  
  // Penalty for wrong number of strokes
  const strokeCountPenalty = strokeScores.length !== totalTemplateStrokes
    ? Math.abs(strokeScores.length - totalTemplateStrokes) * 5
    : 0;
  
  // Calculate weighted overall score
  let overallScore = 
    (orderScore * WEIGHTS.order) +
    (directionScore * WEIGHTS.direction) +
    (accuracyScore * WEIGHTS.accuracy);
  
  // Apply stroke count penalty
  overallScore = Math.max(0, overallScore - strokeCountPenalty);
  
  // Count perfect strokes (order + direction + accuracy > 80)
  const perfectStrokes = validScores.filter(
    s => s.orderCorrect && s.directionCorrect && s.accuracy >= 80
  ).length;
  
  // Generate tips
  const tips = generateTips(strokeScores, totalTemplateStrokes);
  
  return {
    character,
    score: Math.round(overallScore),
    strokeScores,
    orderScore: Math.round(orderScore),
    directionScore: Math.round(directionScore),
    accuracyScore: Math.round(accuracyScore),
    perfectStrokes,
    totalStrokes: totalTemplateStrokes,
    tips,
    practiceMode,
    timeMs,
  };
}

/**
 * Get a performance label based on score
 * Always positive framing!
 */
export function getPerformanceLabel(score: number): {
  label: string;
  emoji: string;
  color: string;
} {
  if (score >= 90) {
    return { label: 'Excellent!', emoji: '🌟', color: '#10B981' };
  }
  if (score >= 75) {
    return { label: 'Great job!', emoji: '✨', color: '#6366F1' };
  }
  if (score >= 60) {
    return { label: 'Good effort!', emoji: '💪', color: '#F59E0B' };
  }
  if (score >= 40) {
    return { label: 'Keep practicing!', emoji: '📝', color: '#3B82F6' };
  }
  return { label: 'Nice try!', emoji: '🎯', color: '#8B5CF6' };
}

/**
 * Determine if score qualifies as "correct" for Smart Layer
 * Uses soft threshold - not a hard fail
 */
export function isScorePassingForSmartLayer(score: number): boolean {
  return score >= 70;
}

