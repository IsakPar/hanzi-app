/**
 * Word Resolver
 * 
 * Resolves Smart Layer queue items to full vocabulary data.
 * Uses the content cache for O(1) lookups.
 */

import { getVocabByIds, getVocabByLevel } from './cache';
import type { CachedVocab } from './types';
import type { PracticeWord } from '../../types/practice';

// CDN base URL for audio files (served directly from R2)
const CDN_BASE = 'https://content.polymasterlabs.com';

/**
 * Construct audio URL from R2 key
 * Audio is served directly from R2/CDN
 */
function buildAudioUrl(audioKey: string | null): string | undefined {
  if (!audioKey) return undefined;
  return `${CDN_BASE}/${audioKey}`;
}

/**
 * Generate MCQ options (1 correct + 3 distractors)
 * Uses vocabulary from the same category/level for plausible distractors
 */
async function generateMcqOptions(
  correctWord: CachedVocab,
  allVocab: CachedVocab[]
): Promise<string[]> {
  const correctAnswer = correctWord.english;
  
  // Get potential distractors from same HSK level
  // Filter out the correct word and any with the same English translation
  const candidates = allVocab
    .filter(v => 
      v.id !== correctWord.id && 
      v.english !== correctAnswer
    )
    // Prefer same category
    .sort((a, b) => {
      const aMatch = a.category === correctWord.category ? 1 : 0;
      const bMatch = b.category === correctWord.category ? 1 : 0;
      return bMatch - aMatch;
    });

  // Get unique English translations to avoid duplicate options
  const seenEnglish = new Set<string>();
  const uniqueDistractors: string[] = [];
  
  for (const candidate of candidates) {
    if (!seenEnglish.has(candidate.english) && uniqueDistractors.length < 3) {
      seenEnglish.add(candidate.english);
      uniqueDistractors.push(candidate.english);
    }
  }

  // If we don't have enough unique distractors, add generic fallbacks
  while (uniqueDistractors.length < 3) {
    const fallback = `Option ${uniqueDistractors.length + 2}`;
    if (!seenEnglish.has(fallback)) {
      uniqueDistractors.push(fallback);
    }
  }

  // Combine and shuffle
  const options = [correctAnswer, ...uniqueDistractors];
  return shuffleArray(options);
}

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Convert cached vocab to PracticeWord format
 */
function toPracticeWord(
  vocab: CachedVocab,
  options?: string[]
): PracticeWord {
  return {
    id: vocab.id,
    hanzi: vocab.hanzi,
    pinyin: vocab.pinyin,
    meaning: vocab.english,
    options,
    // Example sentence data
    sentence: vocab.exampleChinese ?? undefined,
    sentencePinyin: vocab.examplePinyin ?? undefined,
    sentenceMeaning: vocab.exampleEnglish ?? undefined,
    // Audio URLs (served directly from R2/CDN)
    audioUrl: buildAudioUrl(vocab.wordAudioKey),
    sentenceAudioUrl: buildAudioUrl(vocab.exampleAudioKey),
  };
}

// In-memory cache for level vocabulary (for MCQ options)
const levelVocabCache = new Map<number, CachedVocab[]>();

/**
 * Create a resolver function for the practice queue
 * 
 * @param includeMcqOptions Whether to generate MCQ options for each word
 * @returns Resolver function that maps word IDs to PracticeWord objects
 */
export function createWordResolver(includeMcqOptions: boolean = true) {
  return async function resolveWords(targetIds: string[]): Promise<PracticeWord[]> {
    if (targetIds.length === 0) return [];

    // Batch lookup from cache
    const vocabItems = await getVocabByIds(targetIds);

    if (vocabItems.length === 0) {
      console.warn('[WordResolver] No vocabulary found for IDs:', targetIds);
      return [];
    }

    // Get HSK levels we need for MCQ options
    const hskLevels = [...new Set(vocabItems.map(v => v.hskLevel))];

    // Load level vocabulary into cache for MCQ options
    if (includeMcqOptions) {
      for (const level of hskLevels) {
        if (!levelVocabCache.has(level)) {
          const levelVocab = await getVocabByLevel(level);
          levelVocabCache.set(level, levelVocab);
        }
      }
    }

    // Convert to PracticeWord with options
    const practiceWords: PracticeWord[] = [];

    for (const vocab of vocabItems) {
      let options: string[] | undefined;

      if (includeMcqOptions) {
        const levelVocab = levelVocabCache.get(vocab.hskLevel) || [];
        options = await generateMcqOptions(vocab, levelVocab);
      }

      practiceWords.push(toPracticeWord(vocab, options));
    }

    console.log('[WordResolver] Resolved', practiceWords.length, 'words');
    return practiceWords;
  };
}

/**
 * Clear the level vocabulary cache (call when content is re-downloaded)
 */
export function clearResolverCache(): void {
  levelVocabCache.clear();
}

