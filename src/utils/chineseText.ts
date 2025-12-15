/**
 * Chinese text utilities for lesson blocks
 * 
 * Note: We don't use pinyin-pro library to avoid bundle size.
 * Instead, pinyin should come from the lesson data where available.
 */

/**
 * Check if a string contains Chinese characters
 */
export function containsChinese(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

/**
 * Simple pinyin extraction from common patterns
 * For full pinyin support, the data should include it
 */
export function getPinyin(_text: string): string {
  // Return empty - pinyin should come from data
  // This is a placeholder for when lesson data includes pinyin
  return '';
}

/**
 * Format Chinese text with pinyin underneath (for display)
 * Returns an object with both values for flexible rendering
 */
export function getTextWithPinyin(text: string): { hanzi: string; pinyin: string } {
  return { hanzi: text, pinyin: '' };
}

