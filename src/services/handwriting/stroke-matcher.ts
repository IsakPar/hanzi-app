/**
 * Stroke Matcher Service
 * 
 * Core algorithm for comparing user-drawn strokes against template strokes.
 * Uses point-based comparison with direction and order detection.
 */

import type { Point, StrokeScore, StrokeDirection, UserStroke } from '../../types/handwriting';

// ============================================
// Constants
// ============================================

const RESAMPLE_POINTS = 20;           // Points to compare per stroke
const DIRECTION_THRESHOLD = 0.3;      // Tolerance for direction matching
const ACCURACY_MAX_DISTANCE = 150;    // Max distance for 0% accuracy (in 1024x1024 space)

// ============================================
// Point Utilities
// ============================================

/**
 * Calculate Euclidean distance between two points
 */
function distance(p1: Point | number[], p2: Point | number[]): number {
  const x1 = Array.isArray(p1) ? p1[0] : p1.x;
  const y1 = Array.isArray(p1) ? p1[1] : p1.y;
  const x2 = Array.isArray(p2) ? p2[0] : p2.x;
  const y2 = Array.isArray(p2) ? p2[1] : p2.y;
  
  return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

/**
 * Calculate total path length
 */
function pathLength(points: (Point | number[])[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += distance(points[i - 1], points[i]);
  }
  return length;
}

/**
 * Resample a path to have exactly n evenly-spaced points
 */
function resamplePath(points: (Point | number[])[], n: number): number[][] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    const p = points[0];
    const x = Array.isArray(p) ? p[0] : p.x;
    const y = Array.isArray(p) ? p[1] : p.y;
    return Array(n).fill([x, y]);
  }
  
  const totalLength = pathLength(points);
  if (totalLength === 0) {
    const p = points[0];
    const x = Array.isArray(p) ? p[0] : p.x;
    const y = Array.isArray(p) ? p[1] : p.y;
    return Array(n).fill([x, y]);
  }
  
  const interval = totalLength / (n - 1);
  const resampled: number[][] = [];
  
  // Add first point
  const first = points[0];
  resampled.push([
    Array.isArray(first) ? first[0] : first.x,
    Array.isArray(first) ? first[1] : first.y
  ]);
  
  let accumulated = 0;
  let currentIdx = 0;
  
  for (let i = 1; i < n - 1; i++) {
    const targetDist = i * interval;
    
    while (currentIdx < points.length - 1) {
      const segmentLength = distance(points[currentIdx], points[currentIdx + 1]);
      
      if (accumulated + segmentLength >= targetDist) {
        // Interpolate point
        const t = (targetDist - accumulated) / segmentLength;
        const p1 = points[currentIdx];
        const p2 = points[currentIdx + 1];
        
        const x1 = Array.isArray(p1) ? p1[0] : p1.x;
        const y1 = Array.isArray(p1) ? p1[1] : p1.y;
        const x2 = Array.isArray(p2) ? p2[0] : p2.x;
        const y2 = Array.isArray(p2) ? p2[1] : p2.y;
        
        resampled.push([
          x1 + t * (x2 - x1),
          y1 + t * (y2 - y1)
        ]);
        break;
      }
      
      accumulated += segmentLength;
      currentIdx++;
    }
  }
  
  // Add last point
  const last = points[points.length - 1];
  resampled.push([
    Array.isArray(last) ? last[0] : last.x,
    Array.isArray(last) ? last[1] : last.y
  ]);
  
  // Ensure we have exactly n points
  while (resampled.length < n) {
    resampled.push(resampled[resampled.length - 1]);
  }
  
  return resampled.slice(0, n);
}

// ============================================
// Direction Detection
// ============================================

/**
 * Detect the primary direction of a stroke
 */
export function getStrokeDirection(points: (Point | number[])[]): StrokeDirection {
  if (points.length < 2) return 'right';
  
  const start = points[0];
  const end = points[points.length - 1];
  
  const x1 = Array.isArray(start) ? start[0] : start.x;
  const y1 = Array.isArray(start) ? start[1] : start.y;
  const x2 = Array.isArray(end) ? end[0] : end.x;
  const y2 = Array.isArray(end) ? end[1] : end.y;
  
  const dx = x2 - x1;
  const dy = y2 - y1;
  
  const angle = Math.atan2(dy, dx);
  const degrees = (angle * 180 / Math.PI + 360) % 360;
  
  // 8 directions (45 degree segments)
  if (degrees >= 337.5 || degrees < 22.5) return 'right';
  if (degrees >= 22.5 && degrees < 67.5) return 'diagonal-dr';
  if (degrees >= 67.5 && degrees < 112.5) return 'down';
  if (degrees >= 112.5 && degrees < 157.5) return 'diagonal-dl';
  if (degrees >= 157.5 && degrees < 202.5) return 'left';
  if (degrees >= 202.5 && degrees < 247.5) return 'diagonal-ul';
  if (degrees >= 247.5 && degrees < 292.5) return 'up';
  return 'diagonal-ur';
}

/**
 * Check if two directions are compatible
 * Some tolerance for close directions
 */
function directionsMatch(d1: StrokeDirection, d2: StrokeDirection): boolean {
  if (d1 === d2) return true;
  
  // Define adjacent directions that are "close enough"
  const adjacent: Record<StrokeDirection, StrokeDirection[]> = {
    'right': ['diagonal-dr', 'diagonal-ur'],
    'left': ['diagonal-dl', 'diagonal-ul'],
    'up': ['diagonal-ur', 'diagonal-ul'],
    'down': ['diagonal-dr', 'diagonal-dl'],
    'diagonal-dr': ['right', 'down'],
    'diagonal-dl': ['left', 'down'],
    'diagonal-ur': ['right', 'up'],
    'diagonal-ul': ['left', 'up'],
  };
  
  return adjacent[d1]?.includes(d2) || false;
}

// ============================================
// Coordinate Normalization
// ============================================

/**
 * Normalize user points from screen coordinates to 1024x1024 character space
 */
export function normalizeToCharacterSpace(
  points: Point[],
  canvasWidth: number,
  canvasHeight: number,
  padding: number = 0
): number[][] {
  const effectiveWidth = canvasWidth - (padding * 2);
  const effectiveHeight = canvasHeight - (padding * 2);
  
  return points.map(p => [
    ((p.x - padding) / effectiveWidth) * 1024,
    ((p.y - padding) / effectiveHeight) * 1024
  ]);
}

// ============================================
// Stroke Matching
// ============================================

/**
 * Calculate accuracy score between user stroke and template
 * Returns 0-100 score
 */
function calculateAccuracy(
  userPoints: number[][],
  templatePoints: number[][]
): number {
  const userResampled = resamplePath(userPoints, RESAMPLE_POINTS);
  const templateResampled = resamplePath(templatePoints, RESAMPLE_POINTS);
  
  let totalDistance = 0;
  
  for (let i = 0; i < RESAMPLE_POINTS; i++) {
    totalDistance += distance(userResampled[i], templateResampled[i]);
  }
  
  const avgDistance = totalDistance / RESAMPLE_POINTS;
  
  // Convert distance to 0-100 score
  // 0 distance = 100%, ACCURACY_MAX_DISTANCE+ = 0%
  const score = Math.max(0, 100 - (avgDistance / ACCURACY_MAX_DISTANCE) * 100);
  
  return Math.round(score);
}

/**
 * Find the best matching template stroke for a user stroke
 * Returns the index of the best match and its accuracy
 */
export function findBestMatchingStroke(
  userStroke: number[][],
  templateStrokes: number[][][],
  usedIndices: Set<number>
): { index: number; accuracy: number } {
  let bestIndex = -1;
  let bestAccuracy = -1;
  
  for (let i = 0; i < templateStrokes.length; i++) {
    if (usedIndices.has(i)) continue;
    
    const accuracy = calculateAccuracy(userStroke, templateStrokes[i]);
    
    if (accuracy > bestAccuracy) {
      bestAccuracy = accuracy;
      bestIndex = i;
    }
  }
  
  return { index: bestIndex, accuracy: bestAccuracy };
}

/**
 * Match a single user stroke against an expected template stroke
 */
export function matchStroke(
  userStroke: UserStroke,
  templateMedian: number[][],
  expectedIndex: number,
  actualIndex: number,
  canvasWidth: number,
  canvasHeight: number,
  padding: number = 0
): StrokeScore {
  // Normalize user points to character coordinate space
  const normalizedUser = normalizeToCharacterSpace(
    userStroke.points,
    canvasWidth,
    canvasHeight,
    padding
  );
  
  // Check stroke order
  const orderCorrect = actualIndex === expectedIndex;
  
  // Get directions
  const userDirection = getStrokeDirection(normalizedUser);
  const templateDirection = getStrokeDirection(templateMedian);
  const directionCorrect = directionsMatch(userDirection, templateDirection);
  
  // Calculate accuracy
  const accuracy = calculateAccuracy(normalizedUser, templateMedian);
  
  return {
    strokeIndex: expectedIndex,
    orderCorrect,
    directionCorrect,
    accuracy,
    expectedDirection: templateDirection,
    actualDirection: userDirection,
  };
}

/**
 * Match all user strokes against template strokes
 * Handles out-of-order strokes by finding best matches
 */
export function matchAllStrokes(
  userStrokes: UserStroke[],
  templateMedians: number[][][],
  canvasWidth: number,
  canvasHeight: number,
  padding: number = 0
): StrokeScore[] {
  const scores: StrokeScore[] = [];
  const usedTemplateIndices = new Set<number>();
  
  for (let i = 0; i < userStrokes.length; i++) {
    const userStroke = userStrokes[i];
    const normalizedUser = normalizeToCharacterSpace(
      userStroke.points,
      canvasWidth,
      canvasHeight,
      padding
    );
    
    // Find best matching template stroke
    const { index: bestMatchIndex, accuracy } = findBestMatchingStroke(
      normalizedUser,
      templateMedians,
      usedTemplateIndices
    );
    
    if (bestMatchIndex >= 0) {
      usedTemplateIndices.add(bestMatchIndex);
      
      const templateMedian = templateMedians[bestMatchIndex];
      const userDirection = getStrokeDirection(normalizedUser);
      const templateDirection = getStrokeDirection(templateMedian);
      
      scores.push({
        strokeIndex: bestMatchIndex,
        orderCorrect: bestMatchIndex === i,
        directionCorrect: directionsMatch(userDirection, templateDirection),
        accuracy,
        expectedDirection: templateDirection,
        actualDirection: userDirection,
      });
    } else {
      // No matching stroke found - extra stroke
      scores.push({
        strokeIndex: -1,
        orderCorrect: false,
        directionCorrect: false,
        accuracy: 0,
        expectedDirection: 'right',
        actualDirection: getStrokeDirection(normalizedUser),
      });
    }
  }
  
  return scores;
}

