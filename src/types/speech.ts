/**
 * Speech Practice Types
 * 
 * All TypeScript interfaces for the speech/pronunciation practice feature.
 * Uses audio-to-audio matching against ElevenLabs recordings.
 */

// ============================================
// Segment & Content Data (from Portal)
// ============================================

export interface SpeechSegment {
  word: string;                        // "你"
  pinyin: string;                      // "nǐ"
  writtenTone: 0 | 1 | 2 | 3 | 4;     // What's written (3)
  actualTone: 0 | 1 | 2 | 3 | 4;      // What's spoken after sandhi (2)
  startMs: number;                     // Start time in audio
  endMs: number;                       // End time in audio
}

export interface SpeechContent {
  id: string;
  text: string;                        // "你好吗"
  pinyin: string;                      // "nǐ hǎo ma"
  meaning: string;                     // "How are you?"
  segments: SpeechSegment[];
  audioUri: string;                    // Path to ElevenLabs audio
  audioDuration: number;               // Total duration in ms
}

// ============================================
// Pitch Analysis
// ============================================

export interface PitchContour {
  times: number[];                     // Timestamps in ms
  frequencies: number[];               // Hz values (0 = unvoiced)
  confidence: number[];                // 0-1 detection confidence per point
}

export interface PitchPoint {
  time: number;
  frequency: number;
  confidence: number;
}

// ============================================
// Tone Classification
// ============================================

export type TonePattern = 'flat' | 'rising' | 'dipping' | 'falling' | 'neutral';

export const TONE_PATTERNS: Record<number, TonePattern> = {
  0: 'neutral',
  1: 'flat',
  2: 'rising',
  3: 'dipping',
  4: 'falling',
};

// ============================================
// Scoring Results
// ============================================

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface ToneResult {
  segmentIndex: number;
  word: string;
  pinyin: string;
  expectedTone: number;                // actualTone from segment
  detectedTone: number | null;         // What we detected (null = couldn't detect)
  similarity: number;                  // 0-100 pitch contour match
  isCorrect: boolean;
  confidence: ConfidenceLevel;
}

export interface SpeechResult {
  content: SpeechContent;
  overallScore: number;                // 0-100 (displayed as percentage)
  toneScore: number;                   // 0-100
  similarityScore: number;             // 0-100
  toneResults: ToneResult[];
  userAudioUri: string;
  timeMs: number;                      // Recording duration
  confidence: ConfidenceLevel;
}

// ============================================
// Practice State
// ============================================

export type SpeechPhase = 
  | 'beta-warning'                     // Show beta disclaimer
  | 'listening'                        // Playing sample
  | 'ready'                            // Ready to record
  | 'recording'                        // User recording
  | 'processing'                       // Analyzing audio
  | 'results'                          // Show score
  | 'soft-fail';                       // Low confidence - try again

export interface SpeechSessionState {
  contents: SpeechContent[];           // Items to practice
  currentIndex: number;
  phase: SpeechPhase;
  currentResult: SpeechResult | null;
  results: SpeechResult[];
  betaWarningDismissed: boolean;
}

// ============================================
// Audio Recording
// ============================================

export interface RecordingState {
  isRecording: boolean;
  duration: number;                    // Current recording duration in ms
  uri: string | null;                  // Recorded audio file URI
}

// ============================================
// Configuration
// ============================================

export interface SpeechConfig {
  // Scoring thresholds
  passingScore: number;                // Default: 60
  toneMatchThreshold: number;          // Default: 0.65 (lenient)
  confidenceThreshold: number;         // Default: 0.5 for soft fail
  
  // Weights
  toneWeight: number;                  // Default: 0.6
  similarityWeight: number;            // Default: 0.3
  rhythmWeight: number;                // Default: 0.1
  
  // Audio settings
  sampleRate: number;                  // Default: 44100
  pitchMinHz: number;                  // Default: 80 (low voice)
  pitchMaxHz: number;                  // Default: 400 (high voice)
}

export const DEFAULT_SPEECH_CONFIG: SpeechConfig = {
  passingScore: 60,
  toneMatchThreshold: 0.65,
  confidenceThreshold: 0.5,
  
  toneWeight: 0.6,
  similarityWeight: 0.3,
  rhythmWeight: 0.1,
  
  sampleRate: 44100,
  pitchMinHz: 80,
  pitchMaxHz: 400,
};

// ============================================
// Word Selection (for practice screen)
// ============================================

export interface SpeechWord {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  audioUri?: string;
  hskLevel?: number;
  practiced?: boolean;
  lastScore?: number;
}

// ============================================
// Events for Analytics
// ============================================

export interface SpeechEventMetadata {
  score: number;
  toneAccuracy: number;
  confidence: ConfidenceLevel;
  segmentCount: number;
  correctSegments: number;
  recordingDuration: number;
}

