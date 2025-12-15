/**
 * Handwriting Practice Types
 * 
 * All TypeScript interfaces for the character handwriting practice feature.
 * Designed to work with HanziWriter stroke data format.
 */

// ============================================
// Character Data (from HanziWriter format)
// ============================================

export interface CharacterData {
  character: string;
  strokes: string[];           // SVG path data for each stroke
  medians: number[][][];       // [[x,y], [x,y]...] for each stroke centerline
  radStrokes?: number[];       // Indices of radical strokes (optional)
}

// ============================================
// User Input
// ============================================

export interface Point {
  x: number;
  y: number;
}

export interface UserStroke {
  id: string;
  points: Point[];
  startTime: number;
  endTime: number;
}

// ============================================
// Stroke Analysis
// ============================================

export type StrokeDirection = 'left' | 'right' | 'up' | 'down' | 'diagonal-dr' | 'diagonal-dl' | 'diagonal-ur' | 'diagonal-ul';

export interface StrokeScore {
  strokeIndex: number;
  orderCorrect: boolean;       // Drew this stroke in correct sequence position
  directionCorrect: boolean;   // Started/ended in correct direction
  accuracy: number;            // 0-100 how close to template path
  expectedDirection: StrokeDirection;
  actualDirection: StrokeDirection | null;
}

// ============================================
// Scoring Results
// ============================================

export interface WritingResult {
  character: string;
  score: number;               // 0-100 overall score
  strokeScores: StrokeScore[];
  orderScore: number;          // 0-100 for stroke order
  directionScore: number;      // 0-100 for directions
  accuracyScore: number;       // 0-100 for path accuracy
  perfectStrokes: number;
  totalStrokes: number;
  tips: string[];              // Helpful suggestions
  practiceMode: PracticeMode;
  timeMs: number;              // Total time taken
}

// ============================================
// Practice Modes & Phases
// ============================================

export type PracticeMode = 'guided' | 'freehand';

export type PracticePhase = 
  | 'selecting'     // Choosing characters to practice
  | 'guided'        // Overlay visible with hints
  | 'tracing'       // Overlay visible, no hints
  | 'freehand'      // No overlay, full test
  | 'results';      // Showing score

// ============================================
// Session State
// ============================================

export interface WritingSessionState {
  characters: string[];        // Characters to practice
  currentIndex: number;
  currentPhase: PracticePhase;
  mode: PracticeMode;
  userStrokes: UserStroke[];
  results: WritingResult[];
  startTime: number;
}

// ============================================
// Canvas Configuration
// ============================================

export interface CanvasConfig {
  width: number;
  height: number;
  padding: number;
  strokeWidth: number;
  strokeColor: string;
  guideColor: string;
  guideOpacity: number;
  userStrokeColor: string;
  highlightColor: string;
}

export const DEFAULT_CANVAS_CONFIG: CanvasConfig = {
  width: 300,
  height: 300,
  padding: 20,
  strokeWidth: 8,
  strokeColor: '#1E293B',      // textPrimary
  guideColor: '#94A3B8',       // textTertiary
  guideOpacity: 0.3,
  userStrokeColor: '#6366F1',  // primary
  highlightColor: '#10B981',   // success
};

// ============================================
// Smart Layer Integration
// ============================================

export interface HandwritingEventMetadata {
  score: number;
  strokeAccuracy: number;
  orderAccuracy: number;
  directionAccuracy: number;
  practiceMode: PracticeMode;
  strokeCount: number;
  perfectStrokes: number;
}

// ============================================
// Word Selection
// ============================================

export interface WritingWord {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  hskLevel?: number;
  practiced?: boolean;
  lastScore?: number;
}

export interface WordSelectionFilter {
  hskLevel?: number;
  unpracticedOnly?: boolean;
  lowScoreOnly?: boolean;      // Characters with score < 70
  search?: string;
}

