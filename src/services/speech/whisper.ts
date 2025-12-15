/**
 * Whisper Speech Recognition Service
 * 
 * Uses whisper.rn for on-device speech transcription.
 * The tiny multilingual model supports Chinese with word-level timestamps.
 * 
 * Model: ggml-tiny.bin (~74MB)
 * Languages: Multilingual including Chinese
 * Performance: ~1-2 seconds for short phrases on modern devices
 */

import { initWhisper, WhisperContext } from 'whisper.rn';
import { Platform } from 'react-native';

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface TranscriptionResult {
  /** The transcribed text */
  text: string;
  
  /** Detected language */
  language: string;
  
  /** Word-level segments with timestamps */
  segments: TranscriptionSegment[];
  
  /** Processing time in ms */
  processingTimeMs: number;
  
  /** Whether transcription was successful */
  success: boolean;
  
  /** Error message if failed */
  error?: string;
}

export interface TranscriptionSegment {
  /** Transcribed text for this segment */
  text: string;
  
  /** Start time in milliseconds */
  startMs: number;
  
  /** End time in milliseconds */
  endMs: number;
  
  /** Confidence score (0-1) */
  confidence?: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// WHISPER CONTEXT (Singleton)
// ═══════════════════════════════════════════════════════════════════════════

let whisperContext: WhisperContext | null = null;
let isInitializing = false;
let initializationPromise: Promise<WhisperContext | null> | null = null;

/**
 * Get the model path based on platform.
 * The model is bundled with the app in assets/models/
 */
function getModelPath(): number {
  // Use require() to get the bundled asset
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('../../../assets/models/ggml-tiny.bin');
}

/**
 * Initialize Whisper context (singleton pattern).
 * Call this early in app lifecycle to pre-load the model.
 */
export async function initializeWhisper(): Promise<WhisperContext | null> {
  // Return existing context if already initialized
  if (whisperContext) {
    return whisperContext;
  }
  
  // Return existing promise if initialization is in progress
  if (initializationPromise) {
    return initializationPromise;
  }
  
  // Start initialization
  isInitializing = true;
  initializationPromise = (async () => {
    try {
      console.log('[Whisper] Initializing whisper.rn...');
      const startTime = Date.now();
      
      const modelPath = getModelPath();
      
      whisperContext = await initWhisper({
        filePath: modelPath,
      });
      
      console.log(`[Whisper] Initialized in ${Date.now() - startTime}ms`);
      return whisperContext;
    } catch (error) {
      console.error('[Whisper] Failed to initialize:', error);
      whisperContext = null;
      return null;
    } finally {
      isInitializing = false;
    }
  })();
  
  return initializationPromise;
}

/**
 * Check if Whisper is ready for transcription.
 */
export function isWhisperReady(): boolean {
  return whisperContext !== null;
}

/**
 * Check if Whisper is currently initializing.
 */
export function isWhisperInitializing(): boolean {
  return isInitializing;
}

// ═══════════════════════════════════════════════════════════════════════════
// TRANSCRIPTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Transcribe an audio file to text.
 * 
 * @param audioUri - URI to the audio file (WAV format, 16kHz recommended)
 * @param language - Language code (default: 'zh' for Chinese)
 * @returns Transcription result with text and word timestamps
 */
export async function transcribeAudio(
  audioUri: string,
  language: string = 'zh'
): Promise<TranscriptionResult> {
  const startTime = Date.now();
  
  // Ensure Whisper is initialized
  if (!whisperContext) {
    await initializeWhisper();
  }
  
  if (!whisperContext) {
    return {
      text: '',
      language,
      segments: [],
      processingTimeMs: Date.now() - startTime,
      success: false,
      error: 'Whisper not initialized',
    };
  }
  
  try {
    console.log('[Whisper] Transcribing:', audioUri);
    
    // Transcribe with word-level timestamps
    const { promise } = whisperContext.transcribe(audioUri, {
      language,
      maxLen: 1,        // Force word-level segmentation
      tokenTimestamps: true,
      wordThold: 0.01,  // Low threshold to get all words
    });
    
    const { result, segments } = await promise;
    
    const processingTimeMs = Date.now() - startTime;
    console.log(`[Whisper] Transcribed in ${processingTimeMs}ms:`, result);
    
    // Convert segments to our format
    const transcriptionSegments: TranscriptionSegment[] = (segments || []).map((seg: {
      text: string;
      t0: number;
      t1: number;
      confidence?: number;
    }) => ({
      text: seg.text.trim(),
      startMs: Math.round(seg.t0 * 1000),
      endMs: Math.round(seg.t1 * 1000),
      confidence: seg.confidence,
    }));
    
    return {
      text: result.trim(),
      language,
      segments: transcriptionSegments,
      processingTimeMs,
      success: true,
    };
  } catch (error) {
    console.error('[Whisper] Transcription failed:', error);
    return {
      text: '',
      language,
      segments: [],
      processingTimeMs: Date.now() - startTime,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// TEXT COMPARISON
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Compare transcribed text to expected text.
 * Returns a match score (0-100) and per-word results.
 */
export function compareTranscription(
  transcribed: string,
  expected: string
): {
  score: number;
  matchedWords: number;
  totalWords: number;
  wordResults: { word: string; matched: boolean }[];
} {
  // Normalize both strings (remove spaces, punctuation, lowercase)
  const normalize = (text: string) => 
    text.replace(/[\s\u3000]+/g, '') // Remove spaces (including Chinese full-width)
        .replace(/[，。！？、：；""''「」『』（）【】《》〈〉]/g, '') // Remove Chinese punctuation
        .toLowerCase();
  
  const transcribedNorm = normalize(transcribed);
  const expectedNorm = normalize(expected);
  
  // For Chinese, compare character by character
  const expectedChars = [...expectedNorm];
  const transcribedChars = [...transcribedNorm];
  
  let matchedCount = 0;
  const wordResults: { word: string; matched: boolean }[] = [];
  
  // Simple character matching (could be enhanced with edit distance)
  for (let i = 0; i < expectedChars.length; i++) {
    const expectedChar = expectedChars[i];
    const transcribedChar = transcribedChars[i];
    const matched = expectedChar === transcribedChar;
    
    if (matched) {
      matchedCount++;
    }
    
    wordResults.push({
      word: expectedChar,
      matched,
    });
  }
  
  const score = expectedChars.length > 0
    ? Math.round((matchedCount / expectedChars.length) * 100)
    : 0;
  
  console.log('[Whisper] Comparison:', {
    expected: expectedNorm,
    transcribed: transcribedNorm,
    matchedCount,
    totalChars: expectedChars.length,
    score,
  });
  
  return {
    score,
    matchedWords: matchedCount,
    totalWords: expectedChars.length,
    wordResults,
  };
}

/**
 * Convert pinyin to expected Chinese characters for comparison.
 * This is a simple lookup - in production you'd use a proper dictionary.
 */
export function pinyinToHanzi(pinyin: string): string {
  // This is handled by the segments data which already has both
  // For now, we compare the transcription directly to the Chinese text
  return pinyin;
}

// ═══════════════════════════════════════════════════════════════════════════
// CLEANUP
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Release Whisper context to free memory.
 * Call this when speech practice is no longer needed.
 */
export async function releaseWhisper(): Promise<void> {
  if (whisperContext) {
    try {
      await whisperContext.release();
      console.log('[Whisper] Released context');
    } catch (error) {
      console.error('[Whisper] Failed to release:', error);
    }
    whisperContext = null;
    initializationPromise = null;
  }
}

