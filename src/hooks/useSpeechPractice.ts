/**
 * useSpeechPractice - Orchestrator Hook for Speech Practice
 * 
 * This hook coordinates the entire speech practice flow:
 * 1. Pre-load reference audio features (during lesson load)
 * 2. Record user audio with quality gates
 * 3. Preprocess and extract features
 * 4. Score against reference (sound match + tone + rhythm)
 * 5. Provide detailed per-word feedback
 * 
 * Key Features:
 * - 100% offline after reference audio download
 * - VAD gates (rejects silence, noise, gibberish)
 * - MFCC similarity (catches random noises)
 * - Pitch contour comparison (tone accuracy)
 * - Unlimited retries with continue always visible
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';

import {
  startRecording,
  stopRecording,
  hasPermissions,
  requestPermissions,
  extractAudioWithMetadata,
  // Preprocessing
  preprocessAudio,
  // Pitch
  extractPitchContour,
  cleanPitchContour,
  extractSegmentPitch,
  // MFCC
  extractMFCC,
  applyCMVN,
  // DTW
  computeConstrainedDTW,
  cosineSimilarity,
  compareMFCC,
  // Tone
  classifyTone,
  tonesAreClose,
  getContourConfidence,
  // Whisper (NEW - actual speech recognition)
  initializeWhisper,
  transcribeAudio,
  compareTranscription,
  isWhisperReady,
} from '../services/speech';

import { SpeechSegment } from '../types/lesson';
import { PitchContour, ToneResult, ConfidenceLevel } from '../types/speech';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export type SpeechPhase = 
  | 'loading'      // Loading reference features
  | 'ready'        // Ready to record
  | 'playing'      // Playing reference audio
  | 'recording'    // Recording user audio
  | 'processing'   // Analyzing recording
  | 'results';     // Showing results

export interface WordScore {
  word: string;
  pinyin: string;
  expectedTone: number;
  detectedTone: number | null;
  similarity: number;       // 0-100
  isCorrect: boolean;
  confidence: ConfidenceLevel;
  feedback?: string;
}

export interface SpeechResult {
  // Overall metrics
  overall: number;           // 0-100 combined score
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
  
  // Layer scores
  soundMatch: number;        // MFCC similarity (0-100)
  toneAccuracy: number;      // Tone correctness (0-100)
  rhythmMatch: number;       // Tempo similarity (0-100)
  
  // Per-word breakdown
  words: WordScore[];
  
  // Quality
  confidence: ConfidenceLevel;
  isHardFail: boolean;       // VAD/quality failed
  failReason?: string;       // Human-readable reason
  
  // For visualization
  userPitch?: PitchContour;
  referencePitch?: number[];
  
  // Feedback
  feedback: string;
  tips?: string[];
}

export interface ReferenceFeatures {
  mfcc: number[][];
  pitch: number[];
  pitchVoiced: boolean[];
  duration: number;
}

export interface UseSpeechPracticeOptions {
  /** Audio URL for reference */
  audioUrl?: string;
  /** Duration of reference audio in ms */
  audioDurationMs?: number;
  /** Pre-computed MFCC URL for speech comparison */
  mfccUrl?: string;
  /** Segments for per-word scoring */
  segments: SpeechSegment[];
  /** Callback when scoring completes */
  onComplete?: (result: SpeechResult) => void;
}

export interface UseSpeechPracticeReturn {
  // State
  phase: SpeechPhase;
  result: SpeechResult | null;
  recordingDuration: number;
  hasPermission: boolean | null;
  isReferenceLoaded: boolean;
  
  // Actions
  playReference: () => Promise<void>;
  stopReference: () => Promise<void>;
  startRecording: () => Promise<void>;
  stopRecording: () => Promise<void>;
  reset: () => void;
  
  // Reference features (for pre-loading)
  loadReferenceFeatures: () => Promise<void>;
}

// ═══════════════════════════════════════════════════════════════════════════
// SCORING WEIGHTS
// ═══════════════════════════════════════════════════════════════════════════

const WEIGHTS = {
  // When Whisper is available (primary scoring)
  text: 0.40,     // Whisper text match (did they say the right words?)
  sound: 0.25,    // MFCC similarity (pronunciation quality)
  tone: 0.25,     // Tone accuracy
  rhythm: 0.10,   // Tempo match
  
  // Fallback weights when Whisper is unavailable
  fallback: {
    sound: 0.35,
    tone: 0.45,
    rhythm: 0.20,
  },
};

const THRESHOLDS = {
  soundMatchMin: 50,      // Below this = gibberish (boosted scale: raw 17% → 50%)
  voicedRatioMin: 0.15,   // Below this = don't trust tones (lowered for phone mics)
};

// ═══════════════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════════════

export function useSpeechPractice(options: UseSpeechPracticeOptions): UseSpeechPracticeReturn {
  const { audioUrl, audioDurationMs, mfccUrl, segments, onComplete } = options;
  
  // State
  const [phase, setPhase] = useState<SpeechPhase>('loading');
  const [result, setResult] = useState<SpeechResult | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isReferenceLoaded, setIsReferenceLoaded] = useState(false);
  
  // Refs
  const soundRef = useRef<Audio.Sound | null>(null);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const referenceFeatures = useRef<ReferenceFeatures | null>(null);
  
  // ═══════════════════════════════════════════════════════════════════════
  // INITIALIZATION
  // ═══════════════════════════════════════════════════════════════════════
  
  useEffect(() => {
    checkPermissions();
    
    // Initialize Whisper in background (takes a few seconds to load model)
    console.log('[SpeechPractice] Initializing Whisper...');
    initializeWhisper().then((ctx) => {
      if (ctx) {
        console.log('[SpeechPractice] Whisper ready!');
      } else {
        console.log('[SpeechPractice] Whisper unavailable, using MFCC fallback');
      }
    });
    
    return () => {
      cleanup();
    };
  }, []);
  
  const checkPermissions = async () => {
    const granted = await hasPermissions();
    setHasPermission(granted);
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
  // REFERENCE AUDIO LOADING
  // ═══════════════════════════════════════════════════════════════════════
  
  const loadReferenceFeatures = useCallback(async () => {
    // Skip if no valid audio URL (null, undefined, empty string)
    if (!audioUrl || audioUrl.trim() === '') {
      setPhase('ready');
      setIsReferenceLoaded(true);
      return;
    }
    
    try {
      setPhase('loading');
      
      // Load MFCC features if available (for speech comparison)
      if (mfccUrl && mfccUrl.trim() !== '') {
        try {
          console.log('[useSpeechPractice] Loading MFCC features from:', mfccUrl);
          const response = await fetch(mfccUrl);
          if (response.ok) {
            const mfccData = await response.json();
            referenceFeatures.current = {
              mfcc: mfccData.coefficients,
              pitch: [],
              pitchVoiced: [],
              duration: mfccData.durationMs,
            };
            console.log('[useSpeechPractice] MFCC loaded:', {
              frames: mfccData.numFrames,
              coeffs: mfccData.numCoeffs,
              durationMs: mfccData.durationMs,
            });
          } else {
            console.log('[useSpeechPractice] MFCC fetch failed:', response.status);
          }
        } catch (mfccError) {
          console.log('[useSpeechPractice] MFCC load error:', mfccError);
        }
      }
      
      // Load audio file for playback
      const { sound } = await Audio.Sound.createAsync({ uri: audioUrl });
      const status = await sound.getStatusAsync();
      
      if (!status.isLoaded) {
        throw new Error('Failed to load audio');
      }
      
      await sound.unloadAsync();
      
      setIsReferenceLoaded(true);
      setPhase('ready');
    } catch (error) {
      // Silently continue without reference - this is expected when audio isn't available
      console.log('[useSpeechPractice] Reference audio not available, continuing without it');
      setIsReferenceLoaded(true);
      setPhase('ready');
    }
  }, [audioUrl, mfccUrl]);
  
  // Auto-load on mount if URL provided
  useEffect(() => {
    if (audioUrl && !isReferenceLoaded) {
      loadReferenceFeatures();
    } else if (!audioUrl) {
      setPhase('ready');
    }
  }, [audioUrl, loadReferenceFeatures, isReferenceLoaded]);
  
  // ═══════════════════════════════════════════════════════════════════════
  // REFERENCE PLAYBACK
  // ═══════════════════════════════════════════════════════════════════════
  
  const playReference = useCallback(async () => {
    // Skip if no valid audio URL
    if (!audioUrl || audioUrl.trim() === '') return;
    
    try {
      setPhase('playing');
      
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }
      
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: true }
      );
      
      soundRef.current = sound;
      
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setPhase('ready');
          sound.unloadAsync();
          soundRef.current = null;
        }
      });
    } catch (error) {
      // Silently fail - reference audio not available
      console.log('[useSpeechPractice] Could not play reference audio');
      setPhase('ready');
    }
  }, [audioUrl]);
  
  const stopReference = useCallback(async () => {
    if (soundRef.current) {
      await soundRef.current.stopAsync();
      await soundRef.current.unloadAsync();
      soundRef.current = null;
    }
    setPhase('ready');
  }, []);
  
  // ═══════════════════════════════════════════════════════════════════════
  // RECORDING
  // ═══════════════════════════════════════════════════════════════════════
  
  const handleStartRecording = useCallback(async () => {
    // Check/request permissions
    if (!hasPermission) {
      const granted = await requestPermissions();
      if (!granted) return;
      setHasPermission(true);
    }
    
    const { success } = await startRecording();
    if (success) {
      setRecordingDuration(0);
      setPhase('recording');
      
      // Haptic feedback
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
    
    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    const { uri, duration } = await stopRecording();
    
    if (!uri) {
      handleHardFail("Recording failed. Please try again.");
      return;
    }
    
    try {
      await processRecording(uri, duration);
    } catch (error) {
      console.error('Error processing recording:', error);
      handleHardFail("Something went wrong. Please try again.");
    }
  }, [segments, audioDurationMs, onComplete]);
  
  // ═══════════════════════════════════════════════════════════════════════
  // PROCESSING & SCORING
  // ═══════════════════════════════════════════════════════════════════════
  
  const processRecording = async (uri: string, duration: number) => {
    console.log('[SpeechPractice] processRecording started', { uri, duration });
    
    // ═══════════════════════════════════════════════════════════════════════
    // WHISPER TRANSCRIPTION (Primary speech recognition)
    // ═══════════════════════════════════════════════════════════════════════
    
    let whisperResult: {
      text: string;
      textMatchScore: number;
      segments: { text: string; startMs: number; endMs: number }[];
      success: boolean;
    } | null = null;
    
    if (isWhisperReady()) {
      try {
        console.log('[SpeechPractice] Running Whisper transcription...');
        const transcription = await transcribeAudio(uri, 'zh');
        
        if (transcription.success && transcription.text) {
          // Get the expected Chinese text from segments
          const expectedText = segments.map(s => s.word).join('');
          
          // Compare transcribed text to expected
          const comparison = compareTranscription(transcription.text, expectedText);
          
          whisperResult = {
            text: transcription.text,
            textMatchScore: comparison.score,
            segments: transcription.segments,
            success: true,
          };
          
          console.log('[SpeechPractice] Whisper result:', {
            transcribed: transcription.text,
            expected: expectedText,
            textMatchScore: comparison.score,
            wordResults: comparison.wordResults,
            processingTimeMs: transcription.processingTimeMs,
          });
          
          // Early exit: If text match is very low, this is clearly wrong words
          if (comparison.score < 30) {
            console.log('[SpeechPractice] Text mismatch - wrong words spoken');
            handleGibberishFail(comparison.score, 
              `I heard "${transcription.text}" but expected "${expectedText}". Try again!`);
            return;
          }
        } else {
          console.log('[SpeechPractice] Whisper failed:', transcription.error);
        }
      } catch (whisperError) {
        console.log('[SpeechPractice] Whisper error:', whisperError);
      }
    } else {
      console.log('[SpeechPractice] Whisper not ready, using MFCC fallback');
    }
    
    // ═══════════════════════════════════════════════════════════════════════
    // AUDIO PREPROCESSING
    // ═══════════════════════════════════════════════════════════════════════
    
    // Extract audio samples
    const { samples, sampleRate } = await extractAudioWithMetadata(uri);
    console.log('[SpeechPractice] Audio extracted', { samples: samples.length, sampleRate });
    
    if (samples.length === 0) {
      handleHardFail("No audio captured. Try holding the button longer.");
      return;
    }
    
    // Preprocess (resample, normalize, trim, VAD)
    console.log('[SpeechPractice] Preprocessing audio...');
    const preprocessed = preprocessAudio({ samples, sampleRate });
    console.log('[SpeechPractice] Preprocessed', { 
      isUsable: preprocessed.isUsable, 
      samples: preprocessed.samples.length,
      vad: preprocessed.vad 
    });
    
    // Quality gate
    if (!preprocessed.isUsable) {
      handleHardFail(preprocessed.unusableReason || "Audio quality too low.");
      return;
    }
    
    // Extract features
    console.log('[SpeechPractice] Extracting MFCC...');
    const userMFCC = applyCMVN(extractMFCC(preprocessed.samples, preprocessed.sampleRate));
    console.log('[SpeechPractice] MFCC extracted', { frames: userMFCC.coefficients.length });
    
    console.log('[SpeechPractice] Extracting pitch...');
    const userPitchRaw = extractPitchContour(preprocessed.samples, preprocessed.sampleRate);
    const userPitch = cleanPitchContour(userPitchRaw);
    console.log('[SpeechPractice] Pitch extracted', { 
      points: userPitch.frequencies.length,
      samplesAnalyzed: preprocessed.samples.length,
      sampleRate: preprocessed.sampleRate,
      durationMs: (preprocessed.samples.length / preprocessed.sampleRate) * 1000
    });
    
    // Calculate voiced ratio - handle empty pitch contour
    if (userPitch.frequencies.length === 0) {
      console.log('[SpeechPractice] No pitch points extracted - audio too short for analysis');
      // Audio exists but is too short for pitch analysis - give benefit of the doubt
      // This shouldn't happen with normal recordings, but handle gracefully
    }
    
    // Calculate voiced ratio from pitch detection
    const voicedCount = userPitch.frequencies.filter(f => f > 0).length;
    const pitchVoicedRatio = userPitch.frequencies.length > 0 
      ? voicedCount / userPitch.frequencies.length 
      : 0.5;
    
    // Use VAD's voiced ratio as it's more accurate (energy-based vs autocorrelation)
    const vadVoicedRatio = preprocessed.vad.voicedRatio;
    // Use the higher of the two as the effective voiced ratio
    const voicedRatio = Math.max(pitchVoicedRatio, vadVoicedRatio);
    
    console.log('[SpeechPractice] VoicedRatio comparison:', { 
      pitchVoicedRatio, 
      vadVoicedRatio, 
      usingRatio: voicedRatio 
    });
    
    // ═════════════════════════════════════════════════════════════════════
    // LAYER 1: Sound Match (MFCC Comparison + Fallback)
    // ═════════════════════════════════════════════════════════════════════
    
    const snr = preprocessed.vad.snrEstimate;
    const voicedRegionCount = preprocessed.vad.voicedRegions?.length || 0;
    const expectedSyllables = segments.length;
    
    let soundMatch = 0;
    let usedMFCCComparison = false;
    
    // Try MFCC comparison if reference features are available
    let dtwPath: [number, number][] | null = null;
    
    if (referenceFeatures.current?.mfcc && referenceFeatures.current.mfcc.length > 0) {
      try {
        console.log('[SpeechPractice] Using MFCC comparison...');
        
        // Compare user MFCC to reference MFCC using DTW
        const dtwResult = compareMFCC(
          userMFCC.coefficients,
          referenceFeatures.current.mfcc,
          { windowRatio: 0.3 } // Sakoe-Chiba constraint (30% window)
        );
        
        // Store DTW path for word alignment
        dtwPath = dtwResult.path;
        
        // Apply "real-world boost" to account for:
        // 1. Phone mic noise vs studio TTS quality
        // 2. Voice differences (user voice ≠ TTS voice)
        // 3. Encourage learners while still detecting gibberish
        //
        // Raw scores: ~70% = good pronunciation, ~50% = okay, ~30% = poor
        // Boosted:    ~85% = good pronunciation, ~70% = okay, ~50% = poor
        const rawSimilarity = dtwResult.similarity;
        
        // Gentle curve: boost mid-range scores, preserve extremes
        // Formula: 40 + raw * 0.6 (maps 0→40, 50→70, 70→82, 100→100)
        const boostedSimilarity = Math.min(100, Math.round(40 + rawSimilarity * 0.6));
        
        soundMatch = boostedSimilarity;
        usedMFCCComparison = true;
        
        console.log('[SpeechPractice] MFCC DTW result:', {
          distance: dtwResult.distance,
          normalizedDistance: dtwResult.normalizedDistance,
          pathLength: dtwResult.path.length,
          rawSimilarity,
          boostedSimilarity: soundMatch,
        });
      } catch (mfccError) {
        console.log('[SpeechPractice] MFCC comparison failed:', mfccError);
      }
    }
    
    // Fallback: syllable count + voice quality (when no reference MFCC)
    if (!usedMFCCComparison) {
      // Syllable count matching (key for gibberish detection)
      let syllableMatchScore = 100;
      if (expectedSyllables > 0 && voicedRegionCount > 0) {
        const syllableRatio = Math.min(voicedRegionCount, expectedSyllables) / 
                             Math.max(voicedRegionCount, expectedSyllables);
        syllableMatchScore = Math.round(syllableRatio * 100);
      } else if (voicedRegionCount === 0) {
        syllableMatchScore = 0;
      }
      
      // Combine factors for soundMatch
      const snrScore = snr > 20 ? 100 : snr > 15 ? 85 : snr > 10 ? 70 : snr > 5 ? 50 : 30;
      soundMatch = Math.round(
        (syllableMatchScore * 0.4) +
        (voicedRatio * 100 * 0.3) +
        (snrScore * 0.3)
      );
      
      console.log('[SpeechPractice] Fallback syllable matching:', { 
        expectedSyllables, 
        voicedRegionCount, 
        syllableMatchScore,
        soundMatch
      });
      
      // If syllable count is way off, this is likely gibberish
      if (syllableMatchScore < 40 && expectedSyllables >= 2) {
        console.log('[SpeechPractice] Syllable mismatch detected - likely gibberish');
        handleGibberishFail(soundMatch, "That didn't sound like the expected phrase. Try again?");
        return;
      }
    }
    
    // Cap and floor
    soundMatch = Math.max(0, Math.min(100, soundMatch));
    
    // Gibberish detection (low score = likely not the right words)
    if (soundMatch < THRESHOLDS.soundMatchMin) {
      const message = usedMFCCComparison 
        ? "That didn't sound like the expected phrase. Listen to the reference and try again!"
        : undefined;
      handleGibberishFail(soundMatch, message);
      return;
    }
    
    // ═════════════════════════════════════════════════════════════════════
    // LAYER 2: Tone Accuracy (Per-word)
    // ═════════════════════════════════════════════════════════════════════
    
    console.log('[SpeechPractice] Tone scoring check:', { 
      voicedRatio, 
      threshold: THRESHOLDS.voicedRatioMin,
      segmentsCount: segments.length,
      segments: segments.map(s => s.word).join(', ')
    });
    
    let toneAccuracy = 0; // Default to 0 if no segments to score (don't reward silence)
    let wordScores: WordScore[] = [];
    
    // Lower threshold and allow scoring even with fewer voiced frames
    if (voicedRatio > 0.15 && segments.length > 0) {
      // Get audio duration for timing estimation
      const audioDuration = (preprocessed.samples.length / preprocessed.sampleRate) * 1000;
      const referenceDuration = referenceFeatures.current?.duration || audioDurationMs || audioDuration;
      
      // MFCC frame timing (10ms hop = 100 frames/second)
      const hopMs = 10;
      const userFrameCount = userMFCC.coefficients.length;
      const refFrameCount = referenceFeatures.current?.mfcc?.length || userFrameCount;
      
      // Use DTW path for word alignment if available
      let wordTimings: { startMs: number; endMs: number }[] = [];
      
      if (dtwPath && dtwPath.length > 0 && referenceFeatures.current?.mfcc) {
        // DTW-based alignment: map reference frame boundaries to user frames
        console.log('[SpeechPractice] Using DTW path for word alignment:', {
          pathLength: dtwPath.length,
          refFrames: refFrameCount,
          userFrames: userFrameCount,
        });
        
        // Build reverse mapping: for each reference frame, find corresponding user frame
        const refToUserFrame = new Map<number, number>();
        for (const [refIdx, userIdx] of dtwPath) {
          // Take the first mapping for each reference frame
          if (!refToUserFrame.has(refIdx)) {
            refToUserFrame.set(refIdx, userIdx);
          }
        }
        
        // Calculate word boundaries in reference frames, then map to user frames
        segments.forEach((seg, i) => {
          // Reference segment boundaries (as frame indices)
          const refStartFrame = Math.floor((seg.startMs || (i / segments.length) * referenceDuration) / hopMs);
          const refEndFrame = Math.floor((seg.endMs || ((i + 1) / segments.length) * referenceDuration) / hopMs);
          
          // Find corresponding user frames via DTW path
          let userStartFrame = refToUserFrame.get(refStartFrame) ?? Math.floor(refStartFrame * userFrameCount / refFrameCount);
          let userEndFrame = refToUserFrame.get(refEndFrame) ?? Math.floor(refEndFrame * userFrameCount / refFrameCount);
          
          // Fallback: interpolate if exact frame not in path
          if (userStartFrame === undefined) {
            const ratio = refStartFrame / refFrameCount;
            userStartFrame = Math.floor(ratio * userFrameCount);
          }
          if (userEndFrame === undefined) {
            const ratio = refEndFrame / refFrameCount;
            userEndFrame = Math.floor(ratio * userFrameCount);
          }
          
          wordTimings.push({
            startMs: userStartFrame * hopMs,
            endMs: userEndFrame * hopMs,
          });
        });
      } else {
        // Fallback: proportional timing (divide evenly)
        console.log('[SpeechPractice] Using proportional word alignment (no DTW path)');
        const ratio = audioDuration / referenceDuration;
        
        segments.forEach((seg, i) => {
          const refStartMs = seg.startMs || (i / segments.length) * referenceDuration;
          const refEndMs = seg.endMs || ((i + 1) / segments.length) * referenceDuration;
          wordTimings.push({
            startMs: refStartMs * ratio,
            endMs: refEndMs * ratio,
          });
        });
      }
      
      console.log('[SpeechPractice] Segment timing:', { 
        usedDTW: !!dtwPath,
        audioDuration,
        referenceDuration,
        segments: segments.map((s, i) => `${s.word}: ${wordTimings[i].startMs.toFixed(0)}-${wordTimings[i].endMs.toFixed(0)}ms`)
      });
      
      wordScores = segments.map((segment, i) => {
        // Use DTW-aligned or proportional timing
        const userStartMs = wordTimings[i].startMs;
        const userEndMs = wordTimings[i].endMs;
        
        const segmentPitch = extractSegmentPitch(userPitch, userStartMs, userEndMs);
        const segmentConfidence = getContourConfidence(segmentPitch);
        
        console.log(`[SpeechPractice] Word "${segment.word}": ${userStartMs.toFixed(0)}-${userEndMs.toFixed(0)}ms, confidence=${segmentConfidence.toFixed(2)}`);
        
        // Lowered threshold from 0.3 to 0.1 for phone mic tolerance
        if (segmentConfidence < 0.1) {
          return {
            word: segment.word,
            pinyin: segment.pinyin,
            expectedTone: segment.actualTone,
            detectedTone: null,
            similarity: 0,
            isCorrect: false,
            confidence: 'low' as const,
            feedback: "Couldn't detect clearly",
          };
        }
        
        const detectedTone = classifyTone(segmentPitch);
        const toneMatches = tonesAreClose(segment.actualTone, detectedTone);
        const similarity = toneMatches
          ? Math.round(70 + segmentConfidence * 30)
          : Math.round(30 + segmentConfidence * 30);
        
        const confidence: ConfidenceLevel = 
          segmentConfidence > 0.7 ? 'high' :
          segmentConfidence > 0.4 ? 'medium' : 'low';
        
        return {
          word: segment.word,
          pinyin: segment.pinyin,
          expectedTone: segment.actualTone,
          detectedTone,
          similarity,
          isCorrect: toneMatches || similarity >= 65,
          confidence,
          feedback: toneMatches ? undefined : getToneFeedback(segment.actualTone, detectedTone),
        };
      });
      
      const validWords = wordScores.filter(w => w.confidence !== 'low');
      const correctCount = validWords.filter(w => w.isCorrect).length;
      toneAccuracy = validWords.length > 0
        ? Math.round((correctCount / validWords.length) * 100)
        : 0; // Default to 0 if can't determine (don't reward undetectable speech)
      
      console.log('[SpeechPractice] Tone results:', { 
        validWords: validWords.length, 
        correctCount, 
        toneAccuracy 
      });
    } else {
      // Low voiced coverage or no segments - don't reward undetectable speech
      console.log('[SpeechPractice] Skipping tone scoring (no segments or low voice)');
      wordScores = segments.map(segment => ({
        word: segment.word,
        pinyin: segment.pinyin,
        expectedTone: segment.actualTone,
        detectedTone: null,
        similarity: 0,
        isCorrect: false, // Can't verify = not correct
        confidence: 'low' as const,
        feedback: "Couldn't detect your pronunciation",
      }));
      toneAccuracy = 0; // No voice detected = 0% tone accuracy
    }
    
    // ═════════════════════════════════════════════════════════════════════
    // LAYER 3: Rhythm Match
    // ═════════════════════════════════════════════════════════════════════
    
    const referenceDuration = audioDurationMs || duration || 1000; // Default 1s to avoid NaN
    const safeDuration = duration || 1000;
    const durationRatio = Math.min(safeDuration, referenceDuration) / Math.max(safeDuration, referenceDuration);
    const rhythmMatch = Math.round(durationRatio * 100) || 50; // Fallback to 50 if NaN
    
    // ═════════════════════════════════════════════════════════════════════
    // FINAL SCORE
    // ═════════════════════════════════════════════════════════════════════
    
    // Use Whisper text match if available (primary), otherwise fallback to MFCC-only
    const useWhisperScoring = whisperResult?.success && whisperResult.textMatchScore !== undefined;
    const textMatchScore = whisperResult?.textMatchScore ?? 0;
    
    console.log('[SpeechPractice] Scores:', { 
      useWhisperScoring,
      textMatchScore,
      soundMatch, 
      toneAccuracy, 
      rhythmMatch,
      voicedRatio,
      snrEstimate: preprocessed.vad.snrEstimate 
    });
    
    // Calculate overall score based on whether Whisper is available
    const overall = useWhisperScoring
      ? Math.round(
          textMatchScore * WEIGHTS.text +
          soundMatch * WEIGHTS.sound +
          toneAccuracy * WEIGHTS.tone +
          rhythmMatch * WEIGHTS.rhythm
        )
      : Math.round(
          soundMatch * WEIGHTS.fallback.sound +
          toneAccuracy * WEIGHTS.fallback.tone +
          rhythmMatch * WEIGHTS.fallback.rhythm
        );
    
    const grade = getGrade(overall);
    
    const confidence: ConfidenceLevel = 
      voicedRatio > 0.6 && preprocessed.vad.snrEstimate > 10 ? 'high' :
      voicedRatio > 0.4 && preprocessed.vad.snrEstimate > 5 ? 'medium' : 'low';
    
    const feedback = generateFeedback(overall, wordScores, soundMatch, toneAccuracy, rhythmMatch);
    const tips = generateTips(wordScores);
    
    const speechResult: SpeechResult = {
      overall,
      grade,
      soundMatch,
      toneAccuracy,
      rhythmMatch,
      words: wordScores,
      confidence,
      isHardFail: false,
      feedback,
      tips,
      userPitch,
    };
    
    // Haptic feedback based on score
    if (overall >= 80) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (overall >= 50) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    
    setResult(speechResult);
    setPhase('results');
    onComplete?.(speechResult);
  };
  
  // ═══════════════════════════════════════════════════════════════════════
  // FAILURE HANDLERS
  // ═══════════════════════════════════════════════════════════════════════
  
  const handleHardFail = (reason: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    
    const failResult: SpeechResult = {
      overall: 0,
      grade: 'F',
      soundMatch: 0,
      toneAccuracy: 0,
      rhythmMatch: 0,
      words: segments.map(seg => ({
        word: seg.word,
        pinyin: seg.pinyin,
        expectedTone: seg.actualTone,
        detectedTone: null,
        similarity: 0,
        isCorrect: false,
        confidence: 'low' as const,
      })),
      confidence: 'low',
      isHardFail: true,
      failReason: reason,
      feedback: reason,
    };
    
    setResult(failResult);
    setPhase('results');
  };
  
  const handleGibberishFail = (soundMatch: number, customMessage?: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    
    const failResult: SpeechResult = {
      overall: Math.min(soundMatch, 25),
      grade: 'F',
      soundMatch,
      toneAccuracy: 0,
      rhythmMatch: 0,
      words: segments.map(seg => ({
        word: seg.word,
        pinyin: seg.pinyin,
        expectedTone: seg.actualTone,
        detectedTone: null,
        similarity: 0,
        isCorrect: false,
        confidence: 'low' as const,
      })),
      confidence: 'low',
      isHardFail: true,
      failReason: customMessage || "That doesn't sound quite right. Listen to the reference and try again!",
      feedback: "That doesn't sound quite right. Listen to the reference and try again!",
    };
    
    setResult(failResult);
    setPhase('results');
  };
  
  // ═══════════════════════════════════════════════════════════════════════
  // RESET
  // ═══════════════════════════════════════════════════════════════════════
  
  const reset = useCallback(() => {
    setResult(null);
    setRecordingDuration(0);
    setPhase('ready');
  }, []);
  
  // ═══════════════════════════════════════════════════════════════════════
  // RETURN
  // ═══════════════════════════════════════════════════════════════════════
  
  return {
    phase,
    result,
    recordingDuration,
    hasPermission,
    isReferenceLoaded,
    playReference,
    stopReference,
    startRecording: handleStartRecording,
    stopRecording: handleStopRecording,
    reset,
    loadReferenceFeatures,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function getGrade(score: number): 'S' | 'A' | 'B' | 'C' | 'D' | 'F' {
  if (score >= 95) return 'S';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

function generateFeedback(
  overall: number,
  words: WordScore[],
  soundMatch: number,
  toneAccuracy: number,
  rhythmMatch: number
): string {
  if (overall >= 90) {
    return "Excellent! Your pronunciation is very clear.";
  }
  if (overall >= 80) {
    return "Great job! Keep practicing to perfect your tones.";
  }
  if (overall >= 70) {
    return "Good effort! Focus on the highlighted words.";
  }
  if (overall >= 60) {
    return "Nice try. Listen carefully and try again.";
  }
  if (overall >= 40) {
    return "Keep practicing! Pay attention to the tone patterns.";
  }
  return "Don't give up! Listen to the reference audio again.";
}

function generateTips(words: WordScore[]): string[] {
  const tips: string[] = [];
  
  const incorrectWords = words.filter(w => !w.isCorrect && w.confidence !== 'low');
  
  if (incorrectWords.length > 0) {
    const word = incorrectWords[0];
    if (word.feedback) {
      tips.push(word.feedback);
    }
  }
  
  return tips;
}

function getToneFeedback(expected: number, detected: number | null): string {
  if (detected === null) return "Try speaking more clearly";
  
  const toneNames: Record<number, string> = {
    1: 'high flat (first tone)',
    2: 'rising (second tone)',
    3: 'dipping (third tone)',
    4: 'falling (fourth tone)',
    5: 'neutral (fifth tone)',
  };
  
  return `Try ${toneNames[expected] || `tone ${expected}`}`;
}

export default useSpeechPractice;

