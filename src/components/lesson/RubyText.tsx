/**
 * RubyText - Renders Chinese characters with pinyin aligned per-character
 * 
 * Each character sits directly above its pinyin syllable.
 * The pinyin determines the width of each column to ensure proper alignment.
 * 
 * Example:
 *   老     师
 *  lǎo   shī
 */

import React from 'react';
import { View, Text, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { colors } from '../../theme';
import { useLessonSettings } from '../../context/LessonSettingsContext';

interface RubyTextProps {
  hanzi: string;
  pinyin?: string;
  hanziSize?: number;
  pinyinSize?: number;
  hanziStyle?: TextStyle;
  pinyinStyle?: TextStyle;
  containerStyle?: ViewStyle;
  showPinyin?: boolean; // Override global setting
  center?: boolean;
}

export function RubyText({
  hanzi,
  pinyin,
  hanziSize = 28,
  pinyinSize = 12,
  hanziStyle,
  pinyinStyle,
  containerStyle,
  showPinyin: showPinyinOverride,
  center = true,
}: RubyTextProps) {
  const { showPinyin: globalShowPinyin } = useLessonSettings();
  const shouldShowPinyin = showPinyinOverride ?? globalShowPinyin;

  // If no pinyin, just render the hanzi
  if (!pinyin) {
    return (
      <Text style={[styles.hanziOnly, { fontSize: hanziSize }, hanziStyle]}>
        {hanzi}
      </Text>
    );
  }

  // Split into characters and syllables
  const characters = hanzi.split('');
  const syllables = pinyin.split(/\s+/);

  // If counts don't match, fallback to stacked layout
  if (characters.length !== syllables.length) {
    return (
      <View style={[styles.stackedContainer, center && styles.centered, containerStyle]}>
        <Text style={[styles.hanziOnly, { fontSize: hanziSize }, hanziStyle]}>
          {hanzi}
        </Text>
        <Text 
          style={[
            styles.pinyinStacked, 
            { fontSize: pinyinSize }, 
            pinyinStyle,
            !shouldShowPinyin && styles.hidden,
          ]}
        >
          {pinyin}
        </Text>
      </View>
    );
  }

  // Render character-aligned ruby pairs
  return (
    <View style={[styles.rubyContainer, center && styles.centered, containerStyle]}>
      {characters.map((char, index) => (
        <View key={index} style={styles.rubyColumn}>
          {/* Character on top */}
          <Text style={[styles.rubyHanzi, { fontSize: hanziSize }, hanziStyle]}>
            {char}
          </Text>
          {/* Pinyin below - always rendered for consistent height, opacity controls visibility */}
          <Text 
            style={[
              styles.rubyPinyin, 
              { fontSize: pinyinSize }, 
              pinyinStyle,
              !shouldShowPinyin && styles.hidden,
            ]}
          >
            {syllables[index]}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * SentenceRubyText - Handles full sentences with word-based pinyin
 * Groups Hanzi characters based on pinyin syllables to ensure proper alignment
 */
export function SentenceRubyText({ 
    hanzi, 
    pinyin, 
    isActive 
}: { 
    hanzi: string; 
    pinyin?: string; 
    isActive?: boolean;
}) {
    const { showPinyin } = useLessonSettings();
    
    if (!pinyin) {
        return <Text style={[sentenceStyles.hanzi, isActive && sentenceStyles.hanziActive]}>{hanzi}</Text>;
    }

    // Split pinyin by spaces to get word tokens
    const pinyinTokens = pinyin.split(/\s+/).filter(p => p.length > 0);
    
    // Helper to estimate syllable count in a pinyin token (to map to char count)
    // Matches vowel groups: a, e, i, o, u, ü (and toned versions)
    const countSyllables = (token: string): number => {
        // Remove punctuation
        const cleanToken = token.replace(/[^\w\u00C0-\u024F\u1E00-\u1EFF]/g, '');
        // Match vowel groups (simple heuristic)
        // Includes standard vowels and toned vowels
        const matches = cleanToken.match(/[aāáǎàeēéěèiīíǐìoōóǒòuūúǔùüǖǘǚǜ]+/gi);
        return matches ? matches.length : 1; // Default to 1 if no vowels found (rare)
    };

    // Parse Hanzi string into segments matching pinyin tokens
    const segments: { hanzi: string; pinyin: string }[] = [];
    const hanziChars = hanzi.split('');
    let charPointer = 0;

    for (const token of pinyinTokens) {
        let hanziSegment = '';
        let charsToConsume = countSyllables(token);
        
        // Consume Chinese characters
        while (charsToConsume > 0 && charPointer < hanziChars.length) {
            const char = hanziChars[charPointer];
            // Check if Chinese (excluding punctuation)
            if (/[\u4e00-\u9fff]/.test(char)) {
                hanziSegment += char;
                charsToConsume--;
            } else {
                // If we encounter punctuation while looking for chars, attach it
                hanziSegment += char;
            }
            charPointer++;
        }

        // Consume any trailing punctuation after the word
        while (charPointer < hanziChars.length) {
            const nextChar = hanziChars[charPointer];
            if (/[\u4e00-\u9fff]/.test(nextChar)) {
                break; // Stop at next Chinese char
            }
            hanziSegment += nextChar;
            charPointer++;
        }

        segments.push({ hanzi: hanziSegment, pinyin: token });
    }

    // If any Hanzi left over (unmatched), add them without pinyin
    if (charPointer < hanziChars.length) {
        segments.push({ 
            hanzi: hanzi.slice(charPointer), 
            pinyin: '' 
        });
    }

    return (
        <View style={sentenceStyles.container}>
            {segments.map((seg, idx) => (
                <View key={idx} style={sentenceStyles.column}>
                    <Text style={[
                        sentenceStyles.hanzi, 
                        isActive && sentenceStyles.hanziActive
                    ]}>
                        {seg.hanzi}
                    </Text>
                    <Text style={[
                        sentenceStyles.pinyin, 
                        !showPinyin && sentenceStyles.hidden
                    ]}>
                        {seg.pinyin || ' '}
                    </Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
  // Container for ruby-style layout
  rubyContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  centered: {
    justifyContent: 'center',
  },
  // Each character-pinyin column
  rubyColumn: {
    alignItems: 'center', // Center both char and pinyin horizontally
    marginHorizontal: 1,
  },
  // Character style
  rubyHanzi: {
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  // Pinyin style
  rubyPinyin: {
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  // Fallback stacked layout
  stackedContainer: {
    alignItems: 'flex-start',
  },
  hanziOnly: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pinyinStacked: {
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 4,
  },
  // Hidden but space-preserving
  hidden: {
    opacity: 0,
  },
});

const sentenceStyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'flex-start',
        alignItems: 'flex-end',
        rowGap: 8,
    },
    column: {
        alignItems: 'center',
        marginRight: 6, // Space between words
    },
    hanzi: {
        fontSize: 26,
        fontWeight: '600',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    hanziActive: {
        color: colors.primary,
    },
    pinyin: {
        fontSize: 14,
        fontWeight: '500',
        color: colors.primary,
        marginTop: 2,
        textAlign: 'center',
    },
    hidden: {
        opacity: 0,
    },
});
