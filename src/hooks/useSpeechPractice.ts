/**
 * useSpeechPractice - Simplified Offline Tone Scoring Hook
 * 
 * Based on the PRD: Pure pitch-based scoring, no STT, no ML.
 * 
 * Flow:
 * 1. User sees word, hears reference audio
 * 2. User speaks
 * 3. Extract pitch, segment syllables, score tones
 * 4. Show pass/fail with one actionable tip
 * 
 * Key Features:
 * - 100% offline
 * - Deterministic (same input = same output)
 * - Fast (<200ms latency)
 * - Simple pass/fail with clear feedback
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';

import {
  startRecording,
  stopRecording,
  hasPermissions,
  requestPermissions,
  playAudio,
  scoreWord,
  extractTonesFromSegments,
  type ToneScoringResult,
  type WordMetadata,
} from '../services/speech';

import { SpeechSegment } from '../types/lesson';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type SpeechPhase = 
  | 'loading'      // Loading reference audio
  | 'ready'        // Ready to record
  | 'playing'      // Playing reference audio
  | 'recording'    // Recording user audio
  | 'processing'   // Scoring recording
  | 'results';     // Showing results

export interface SpeechResult {
  /** Did user pass? */
  passed: boolean;
  
  /** Overall score (0-100) */
  score: number;
  
  /** Per-syllable scores (0-100 each) */
  syllableScores: number[];
  
  /** Expected tones */
  expectedTones: number[];
  
  /** Detected tones */
  detectedTones: number[];
  
  /** Feedback message to show user */
  feedback: string;
  
  /** Feedback key for analytics (e.g., 'tone1_slope', 'good', 'no_voice') */
  feedbackKey: string;
  
  /** Index of worst syllable (for highlighting) */
  worstSyllableIndex: number;
}

export interface UseSpeechPracticeOptions {
  /** Chinese text to practice */
  text: string;
  
  /** Pinyin with tones */
  pinyin: string;
  
  /** Individual segments with tone info */
  segments: SpeechSegment[];
  
  /** URL to reference audio */
  audioUrl?: string;
  
  /** Callback when practice is complete */
  onComplete?: (passed: boolean, score: number) => void;
}

export interface UseSpeechPracticeReturn {
  // State
  phase: SpeechPhase;
  hasPermission: boolean;
  recordingDuration: number;
  result: SpeechResult | null;
  attempts: number;
  
  // Actions
  playReference: () => Promise<void>;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  retry: () => void;
  
  // Loading state
  isLoading: boolean;
  error: string | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════════════

export function useSpeechPractice(options: UseSpeechPracticeOptions): UseSpeechPracticeReturn {
  const { text, pinyin, segments, audioUrl, onComplete } = options;
  
  // State
  const [phase, setPhase] = useState<SpeechPhase>('loading');
  const [hasPermission, setHasPermission] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [result, setResult] = useState<SpeechResult | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  // Refs
  const soundRef = useRef<Audio.Sound | null>(null);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const wordMetadataRef = useRef<WordMetadata | null>(null);
  
  // ═══════════════════════════════════════════════════════════════════════
  // INITIALIZATION
  // ═══════════════════════════════════════════════════════════════════════
  
  useEffect(() => {
    initializeAsync();
    
    return () => {
      cleanup();
    };
  }, []);
  
  const initializeAsync = async () => {
    // Check permissions
    const granted = await hasPermissions();
    setHasPermission(granted);
    
    // Extract word metadata from segments
    wordMetadataRef.current = extractTonesFromSegments(segments);
    console.log('[SpeechPractice] Word metadata:', wordMetadataRef.current);
    
    // Pre-load reference audio if available
    if (audioUrl) {
      try {
        const { sound } = await Audio.Sound.createAsync(
          { uri: audioUrl },
          { shouldPlay: false }
        );
        soundRef.current = sound;
        console.log('[SpeechPractice] Reference audio loaded');
      } catch (err) {
        console.log('[SpeechPractice] No reference audio available');
      }
    }
    
    setPhase('ready');
  };
  
  const cleanup = () => {
    if (soundRef.current) {
      soundRef.current.unloadAsync();
      soundRef.current = null;
    }
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
  };
  
  // ═══════════════════════════════════════════════════════════════════════
  // PLAY REFERENCE
  // ═══════════════════════════════════════════════════════════════════════
  
  const handlePlayReference = useCallback(async () => {
    if (!soundRef.current) {
      console.log('[SpeechPractice] No reference audio to play');
      return;
    }
    
    try {
      setPhase('playing');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      await soundRef.current.setPositionAsync(0);
      await soundRef.current.playAsync();
      
      // Wait for playback to finish
      soundRef.current.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setPhase('ready');
        }
      });
    } catch (err) {
      console.error('[SpeechPractice] Error playing reference:', err);
      setPhase('ready');
    }
  }, []);
  
  // ═══════════════════════════════════════════════════════════════════════
  // RECORDING
  // ═══════════════════════════════════════════════════════════════════════
  
  const handleStartRecording = useCallback(async () => {
    // Check permissions
    if (!hasPermission) {
      const granted = await requestPermissions();
      if (!granted) return;
      setHasPermission(true);
    }
    
    const { success } = await startRecording();
    if (success) {
      setRecordingDuration(0);
      setPhase('recording');
      setError(null);
      
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      
      // Duration timer
      recordingIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 100);
      }, 100);
    }
  }, [hasPermission]);
  
  const handleStopRecording = useCallback(async () => {
    // Clear timer
    if (recordingIntervalRef.current) {
      clearInterval(recordingIntervalRef.current);
      recordingIntervalRef.current = null;
    }
    
    setPhase('processing');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    const { uri, duration } = await stopRecording();
    
    if (!uri) {
      setError("Recording failed. Please try again.");
      setPhase('ready');
      return;
    }
    
    // Score the recording
    await processRecording(uri);
  }, [segments]);
  
  // ═══════════════════════════════════════════════════════════════════════
  // PROCESSING (Pure Tone Scoring)
  // ═══════════════════════════════════════════════════════════════════════
  
  const processRecording = async (uri: string) => {
    console.log('[SpeechPractice] Processing recording:', uri);
    
    const metadata = wordMetadataRef.current;
    if (!metadata) {
      setError("No word metadata available.");
      setPhase('ready');
      return;
    }
    
    try {
      // Score the word using pure pitch/tone analysis
      const scoringResult = await scoreWord(uri, metadata);
      
      console.log('[SpeechPractice] Scoring result:', scoringResult);
      
      // Convert to our result format
      const speechResult: SpeechResult = {
        passed: scoringResult.passed,
        score: Math.round(scoringResult.finalScore * 100),
        syllableScores: scoringResult.perSyllableScores.map(s => Math.round(s * 100)),
        expectedTones: scoringResult.expectedTones,
        detectedTones: scoringResult.detectedTones,
        feedback: scoringResult.feedbackMessage,
        feedbackKey: scoringResult.feedbackKey,
        worstSyllableIndex: scoringResult.worstSyllableIndex,
      };
      
      setResult(speechResult);
      setAttempts(prev => prev + 1);
      setPhase('results');
      
      // Haptic feedback based on result
      if (scoringResult.passed) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      
      // Callback
      if (onComplete) {
        onComplete(scoringResult.passed, speechResult.score);
      }
      
    } catch (err) {
      console.error('[SpeechPractice] Scoring error:', err);
      setError("Something went wrong. Please try again.");
      setPhase('ready');
    }
  };
  
  // ═══════════════════════════════════════════════════════════════════════
  // RETRY
  // ═══════════════════════════════════════════════════════════════════════
  
  const handleRetry = useCallback(() => {
    setResult(null);
    setError(null);
    setPhase('ready');
  }, []);
  
  // ═══════════════════════════════════════════════════════════════════════
  // RETURN
  // ═══════════════════════════════════════════════════════════════════════
  
  return {
    // State
    phase,
    hasPermission,
    recordingDuration,
    result,
    attempts,
    
    // Actions
    playReference: handlePlayReference,
    startRecording: handleStartRecording,
    stopRecording: handleStopRecording,
    retry: handleRetry,
    
    // Loading state
    isLoading: phase === 'loading' || phase === 'processing',
    error,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// LEGACY EXPORTS (for backwards compatibility)
// ═══════════════════════════════════════════════════════════════════════════

export type { SpeechSegment };
