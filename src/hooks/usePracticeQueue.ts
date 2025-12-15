/**
 * usePracticeQueue Hook
 * Connects practice sessions to Smart Layer with multiple queue modes
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useMetrics } from '../context/MetricsContext';
import type { PracticeResult, PracticeWord, FlashcardResult, McqResult, TypingResult } from '../types/practice';
import { getLearnQueue, getReviewQueue, getTestQueue, getLessonQueue } from '../services/vocabulary';

// Fallback words when Smart Layer is disabled or queue is empty
const FALLBACK_WORDS: PracticeWord[] = [
  { 
    id: 'fallback-1',
    hanzi: '你好', 
    pinyin: 'nǐ hǎo', 
    meaning: 'Hello', 
    options: ['Hello', 'Goodbye', 'Thank you', 'Sorry'],
    sentence: '你好，很高兴见到你。',
    sentencePinyin: 'Nǐ hǎo, hěn gāoxìng jiàn dào nǐ.',
    sentenceMeaning: 'Hello, nice to meet you.'
  },
  { 
    id: 'fallback-2',
    hanzi: '谢谢', 
    pinyin: 'xiè xie', 
    meaning: 'Thank you', 
    options: ['Sorry', 'Thank you', 'Please', 'Excuse me'],
    sentence: '谢谢你的帮助。',
    sentencePinyin: 'Xièxie nǐ de bāngzhù.',
    sentenceMeaning: 'Thank you for your help.'
  },
  { 
    id: 'fallback-3',
    hanzi: '再见', 
    pinyin: 'zài jiàn', 
    meaning: 'Goodbye', 
    options: ['Hello', 'Good morning', 'Goodbye', 'Good night'],
    sentence: '再见，明天见。',
    sentencePinyin: 'Zàijiàn, míngtiān jiàn.',
    sentenceMeaning: 'Goodbye, see you tomorrow.'
  },
];

/** Empty state messages for each queue mode */
const EMPTY_MESSAGES: Record<QueueMode, string> = {
  learn: 'Download content to start learning',
  review: 'All caught up! 🎉 Nothing due for review',
  test: 'Complete some lessons first to unlock test mode',
  lesson: 'No words in this lesson yet',
};

/** Queue mode determines what words to practice */
export type QueueMode = 'learn' | 'review' | 'test' | 'lesson';

interface UsePracticeQueueOptions {
  /** Queue mode: learn, review, test, or lesson */
  mode?: QueueMode;
  /** HSK level for test/lesson modes */
  hskLevel?: number;
  /** Lesson number for lesson mode */
  lessonNumber?: number;
  /** Current lesson index for test mode (to filter unlocked words) */
  currentLessonIndex?: number;
  /** Max items to fetch */
  maxItems?: number;
  /** Resolver function to convert target IDs to PracticeWord objects */
  resolveWords?: (targetIds: string[]) => Promise<PracticeWord[]>;
  /** Weight for test mode (reduced SRS impact) */
  testWeight?: number;
}

interface UsePracticeQueueReturn {
  /** The list of words to practice */
  queue: PracticeWord[];
  /** Current word index */
  currentIndex: number;
  /** Current word (or undefined if complete) */
  currentWord: PracticeWord | undefined;
  /** Whether the queue is still loading */
  isLoading: boolean;
  /** Whether all words have been practiced */
  isComplete: boolean;
  /** Progress percentage (0-100) */
  progress: number;
  /** Whether we're using fallback data */
  isFallback: boolean;
  /** Message when queue is empty (null if queue has items) */
  emptyReason: string | null;
  /** Record a practice result and move to next */
  recordResult: (result: PracticeResult) => Promise<void>;
  /** Skip current word without recording */
  skip: () => void;
  /** Reset the session */
  reset: () => void;
}

export function usePracticeQueue(options: UsePracticeQueueOptions = {}): UsePracticeQueueReturn {
  const { 
    mode = 'learn',
    hskLevel = 1, 
    lessonNumber,
    currentLessonIndex = 0,
    maxItems = 20, 
    resolveWords,
    testWeight = 0.5,
  } = options;
  const { record, isReady, isEnabled } = useMetrics();
  
  const [queue, setQueue] = useState<PracticeWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);
  const [emptyReason, setEmptyReason] = useState<string | null>(null);
  
  // Prevent double-loading
  const loadingRef = useRef(false);

  // Load queue on mount or when mode/params change
  // Wait for both Smart Layer (isReady) and resolver to be available
  useEffect(() => {
    if (!isReady) return;
    // If resolver is expected but not yet provided, wait
    // (This handles the case where ContentProvider is still initializing)
    loadQueue();
  }, [isReady, mode, hskLevel, lessonNumber, currentLessonIndex, resolveWords]);

  const loadQueue = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setEmptyReason(null);
    
    try {
      // If Smart Layer is disabled and not in test/lesson mode, use fallback
      if (!isEnabled && (mode === 'learn' || mode === 'review')) {
        console.warn('[PracticeQueue] Using FALLBACK_WORDS – Smart Layer disabled');
        setQueue(FALLBACK_WORDS);
        setIsFallback(true);
        setIsLoading(false);
        loadingRef.current = false;
        return;
      }

      // Get word IDs based on mode
      let wordIds: string[];
      
      switch (mode) {
        case 'learn':
          wordIds = await getLearnQueue(maxItems);
          break;
        case 'review':
          wordIds = await getReviewQueue(maxItems);
          break;
        case 'test':
          wordIds = await getTestQueue(hskLevel, currentLessonIndex, 50);
          break;
        case 'lesson':
          if (lessonNumber === undefined) {
            console.error('[PracticeQueue] Lesson mode requires lessonNumber');
            wordIds = [];
          } else {
            wordIds = await getLessonQueue(hskLevel, lessonNumber);
          }
          break;
        default:
          wordIds = [];
      }

      console.log(`[PracticeQueue] ${mode} queue:`, wordIds.length, 'items');

      // Handle empty queue with appropriate message
      if (wordIds.length === 0) {
        setEmptyReason(EMPTY_MESSAGES[mode]);
        setQueue([]);
        setIsFallback(false);
        setIsLoading(false);
        loadingRef.current = false;
        return;
      }

      // Resolve target IDs to word objects
      if (resolveWords) {
        const words = await resolveWords(wordIds);
        if (words.length === 0) {
          console.warn('[PracticeQueue] Resolver returned empty – using fallback');
          setQueue(FALLBACK_WORDS);
          setIsFallback(true);
        } else {
          setQueue(words);
          setIsFallback(false);
        }
      } else {
        // No resolver provided, use fallback
        console.warn('[PracticeQueue] Using FALLBACK_WORDS – no resolver');
        setQueue(FALLBACK_WORDS);
        setIsFallback(true);
      }
      
      setIsLoading(false);
    } catch (err) {
      console.error('[PracticeQueue] Failed to load queue:', err);
      setQueue(FALLBACK_WORDS);
      setIsFallback(true);
      setIsLoading(false);
    } finally {
      loadingRef.current = false;
    }
  }, [isEnabled, mode, hskLevel, lessonNumber, currentLessonIndex, maxItems, resolveWords]);

  const recordResult = useCallback(async (result: PracticeResult) => {
    const word = queue[currentIndex];
    if (!word) {
      console.warn('[PracticeQueue] recordResult called with no current word');
      return;
    }

    // Don't record fallback words to Smart Layer
    if (isFallback) {
      console.log('[PracticeQueue] Skipping record for fallback word', { wordId: word.id });
      setCurrentIndex(i => i + 1);
      return;
    }

    // Test mode uses reduced weight for SRS
    const weight = mode === 'test' ? testWeight : 1.0;

    try {
      if (result.kind === 'flashcard') {
        console.log('[PracticeQueue] Recording flashcard result', {
          wordId: word.id,
          correct: result.correct,
          durationMs: result.durationMs,
          mode,
          weight,
        });
        
        await record({
          targetId: word.id,
          targetType: 'word',
          mode: 'flashcard',
          correct: result.correct,
          durationMs: result.durationMs,
          weight,
        });
      } else if (result.kind === 'mcq') {
        console.log('[PracticeQueue] Recording MCQ result', {
          wordId: word.id,
          attempts: result.attempts,
          durationMs: result.durationMs,
          mode,
          weight,
        });
        
        await record({
          targetId: word.id,
          targetType: 'word',
          mode: 'quiz',
          correct: result.attempts <= 3,
          durationMs: result.durationMs,
          attempts: result.attempts,
          weight,
        });
      } else if (result.kind === 'typing') {
        console.log('[PracticeQueue] Recording typing result', {
          wordId: word.id,
          correct: result.correct,
          durationMs: result.durationMs,
          mode,
          weight,
        });
        
        await record({
          targetId: word.id,
          targetType: 'word',
          mode: 'typing',
          correct: result.correct,
          durationMs: result.durationMs,
          weight,
        });
      }
    } catch (err) {
      console.error('[PracticeQueue] Failed to record result:', err);
    }

    // Move to next word
    setCurrentIndex(i => i + 1);
  }, [queue, currentIndex, isFallback, mode, testWeight, record]);

  const skip = useCallback(() => {
    setCurrentIndex(i => i + 1);
  }, []);

  const reset = useCallback(() => {
    setCurrentIndex(0);
    setIsLoading(true);
    loadQueue();
  }, [loadQueue]);

  const currentWord = queue[currentIndex];
  const isComplete = currentIndex >= queue.length && queue.length > 0;
  const progress = queue.length > 0 ? (currentIndex / queue.length) * 100 : 0;

  return {
    queue,
    currentIndex,
    currentWord,
    isLoading,
    isComplete,
    progress,
    isFallback,
    emptyReason,
    recordResult,
    skip,
    reset,
  };
}

