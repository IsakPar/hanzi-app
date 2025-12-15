/**
 * Queue Builders
 * 
 * Functions that return word IDs for different practice modes.
 * These are the "what to practice" logic, separate from "how to practice".
 */

import { getQueue } from '../metrics';
import { getVocabByLevel, getLesson } from '../content';
import { getDueItems } from '../metrics/storage';

// ═══════════════════════════════════════════════════════════
// LEARN QUEUE - Smart Layer review + new words from curriculum
// ═══════════════════════════════════════════════════════════

/**
 * Get a smart mix of words for learning.
 * 
 * Combines:
 * 1. Due items from Smart Layer (spaced repetition)
 * 2. NEW words from curriculum (if queue is small)
 * 
 * For fresh installs, this ensures users have words to practice.
 */
export async function getLearnQueue(limit: number = 20): Promise<string[]> {
  try {
    // Get due/weak items from Smart Layer
    const smartQueue = await getQueue(limit);
    const queueIds = smartQueue.map(item => item.tid);
    console.log('[QueueBuilder] Smart Layer queue:', queueIds.length, 'items');
    
    // If we have enough items, use them
    if (queueIds.length >= limit) {
      console.log('[QueueBuilder] Learn queue:', queueIds.length, 'items (from Smart Layer)');
      return queueIds;
    }
    
    // Need more words - get NEW words from curriculum
    const remaining = limit - queueIds.length;
    const seenIds = new Set(queueIds);
    
    // Get HSK1 vocab from cache
    const allVocab = await getVocabByLevel(1);
    
    if (allVocab.length === 0) {
      console.log('[QueueBuilder] No vocab in cache - download HSK1 first');
      return queueIds;
    }
    
    // Filter to words not already in queue, shuffle, and take what we need
    const newWords = allVocab
      .filter(v => !seenIds.has(v.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, remaining);
    
    const newIds = newWords.map(v => v.id);
    const combined = [...queueIds, ...newIds];
    
    console.log('[QueueBuilder] Learn queue:', combined.length, 'items', 
      `(${queueIds.length} review + ${newIds.length} new)`);
    
    return combined;
  } catch (err) {
    console.error('[QueueBuilder] Failed to get learn queue:', err);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════
// REVIEW QUEUE - SRS due items only
// ═══════════════════════════════════════════════════════════

/**
 * Get items that are due for SRS review.
 * Only returns items where dueDate <= now.
 */
export async function getReviewQueue(limit: number = 20): Promise<string[]> {
  try {
    const now = Date.now();
    const dueItems = await getDueItems(now, limit);
    console.log('[QueueBuilder] Review queue:', dueItems.length, 'due items');
    return dueItems.map(item => item.atomId);
  } catch (err) {
    console.error('[QueueBuilder] Failed to get review queue:', err);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════
// TEST QUEUE - Random from learned words
// ═══════════════════════════════════════════════════════════

/**
 * Get random words for self-testing.
 * Only includes words the user has "unlocked" (introLessonIndex <= current).
 */
export async function getTestQueue(
  hskLevel: number,
  currentLessonIndex: number,
  limit: number = 50
): Promise<string[]> {
  try {
    const allVocab = await getVocabByLevel(hskLevel);
    
    // Only words user has learned (unlocked through lessons)
    const learned = allVocab.filter(v => v.introLessonIndex <= currentLessonIndex);
    
    if (learned.length === 0) {
      console.log('[QueueBuilder] Test queue: no learned words yet');
      return [];
    }
    
    // Shuffle and take limit
    const shuffled = shuffleArray(learned);
    const selected = shuffled.slice(0, limit);
    
    console.log('[QueueBuilder] Test queue:', selected.length, 'words from', learned.length, 'learned');
    return selected.map(v => v.id);
  } catch (err) {
    console.error('[QueueBuilder] Failed to get test queue:', err);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════
// LESSON QUEUE - Specific lesson's words + alternatives
// ═══════════════════════════════════════════════════════════

export interface LessonQueueOptions {
  /** Include slot alternatives and connected words for variety. Default: true */
  includeAlternatives?: boolean;
  /** Maximum words to return. Default: 30 */
  maxItems?: number;
}

/**
 * Get words from a specific lesson.
 * 
 * If includeAlternatives is true (default), also includes:
 * - Slot alternatives (e.g., 我 → [我们, 你, 他们])
 * - Connected words (related vocabulary)
 * 
 * This creates more immersive, varied practice sessions.
 */
export async function getLessonQueue(
  hskLevel: number,
  lessonNumber: number,
  options?: LessonQueueOptions
): Promise<string[]> {
  const { includeAlternatives = true, maxItems = 30 } = options || {};
  
  try {
    const lesson = await getLesson(hskLevel, lessonNumber);
    
    if (!lesson) {
      console.warn('[QueueBuilder] Lesson not found:', hskLevel, lessonNumber);
      return [];
    }
    
    // Start with core vocabulary
    const wordIds: string[] = [...lesson.targetVocabulary];
    
    // Add alternatives and connected words if requested and available
    if (includeAlternatives && lesson.practiceData) {
      const practiceData = lesson.practiceData;
      
      // Add slot alternatives
      for (const slot of practiceData.slots) {
        wordIds.push(...slot.alternatives);
      }
      
      // Add connected words
      wordIds.push(...practiceData.connectedWords);
      
      console.log('[QueueBuilder] Lesson queue (expanded):', {
        core: lesson.targetVocabulary.length,
        slots: practiceData.slots.length,
        alternatives: practiceData.slots.reduce((n, s) => n + s.alternatives.length, 0),
        connected: practiceData.connectedWords.length,
      });
    } else {
      console.log('[QueueBuilder] Lesson queue (core only):', lesson.targetVocabulary.length, 'words');
    }
    
    // Dedupe and shuffle
    const unique = [...new Set(wordIds)];
    const shuffled = shuffleArray(unique);
    
    console.log('[QueueBuilder] Lesson queue total:', shuffled.length, 'unique words');
    return shuffled.slice(0, maxItems);
  } catch (err) {
    console.error('[QueueBuilder] Failed to get lesson queue:', err);
    return [];
  }
}

// ═══════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════

/**
 * Fisher-Yates shuffle
 */
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

