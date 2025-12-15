/**
 * Character Loader Service
 * 
 * Loads and caches character stroke data from bundled HanziWriter dataset.
 * Works 100% offline - all data is bundled with the app.
 */

import type { CharacterData } from '../../types/handwriting';

// Lazy-load stroke database to avoid startup crashes
let database: Record<string, CharacterData> = {};
let isLoaded = false;

function loadDatabase(): void {
  if (isLoaded) return;
  try {
    // Use require for better Metro compatibility with large JSON
    const data = require('../../data/hanzi-strokes/stroke-database.json');
    database = data as Record<string, CharacterData>;
    isLoaded = true;
  } catch (error) {
    console.warn('[CharacterLoader] Failed to load stroke database:', error);
    database = {};
    isLoaded = true;
  }
}

// In-memory cache for frequently accessed characters
const cache = new Map<string, CharacterData>();

/**
 * Get stroke data for a single character
 */
export function getCharacterData(char: string): CharacterData | null {
  loadDatabase();
  
  // Check cache first
  if (cache.has(char)) {
    return cache.get(char)!;
  }
  
  // Look up in database
  const data = database[char];
  
  if (data) {
    // Cache for future lookups
    cache.set(char, data);
    return data;
  }
  
  return null;
}

/**
 * Check if a character has stroke data available
 */
export function isCharacterSupported(char: string): boolean {
  loadDatabase();
  return char in database;
}

/**
 * Get stroke data for multiple characters
 * Returns only characters that have data available
 */
export function getCharactersData(chars: string[]): Map<string, CharacterData> {
  const result = new Map<string, CharacterData>();
  
  for (const char of chars) {
    const data = getCharacterData(char);
    if (data) {
      result.set(char, data);
    }
  }
  
  return result;
}

/**
 * Filter a list of characters to only those with stroke data
 */
export function filterSupportedCharacters(chars: string[]): string[] {
  return chars.filter(char => isCharacterSupported(char));
}

/**
 * Get the number of strokes for a character
 */
export function getStrokeCount(char: string): number {
  const data = getCharacterData(char);
  return data ? data.strokes.length : 0;
}

/**
 * Extract individual characters from a word/phrase
 * Filters out non-Chinese characters
 */
export function extractChineseCharacters(text: string): string[] {
  // Unicode range for CJK Unified Ideographs
  const chineseRegex = /[\u4e00-\u9fff]/g;
  const matches = text.match(chineseRegex);
  return matches || [];
}

/**
 * Get total number of characters in the database
 */
export function getDatabaseSize(): number {
  loadDatabase();
  return Object.keys(database).length;
}

/**
 * Clear the cache (useful for memory management)
 */
export function clearCache(): void {
  cache.clear();
}

/**
 * Preload characters into cache for faster access
 */
export function preloadCharacters(chars: string[]): void {
  for (const char of chars) {
    getCharacterData(char);
  }
}

