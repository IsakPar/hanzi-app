/**
 * MixedTextWithPinyin - Renders mixed Chinese/English text with pinyin under Chinese parts
 * 
 * The pinyin appears as a group, centered directly under the Chinese characters.
 * All text (English and Chinese) stays on the same baseline.
 * 
 * Example:
 *   "What does 老师 mean?" + "lǎoshī"
 *   
 *   Renders as:
 *   What does 老师 mean?
 *             lǎoshī
 */

import React from 'react';
import { View, Text, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { colors } from '../../theme';
import { useLessonSettings } from '../../context/LessonSettingsContext';

interface MixedTextWithPinyinProps {
  text: string;
  pinyin?: string;
  textSize?: number;
  pinyinSize?: number;
  textStyle?: TextStyle;
  pinyinStyle?: TextStyle;
  containerStyle?: ViewStyle;
  showPinyin?: boolean;
  center?: boolean;
}

// Regex to match Chinese character sequences
const CHINESE_REGEX = /([\u4e00-\u9fff]+)/g;

interface TextSegment {
  text: string;
  isChinese: boolean;
}

function splitTextSegments(text: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  
  CHINESE_REGEX.lastIndex = 0;
  
  while ((match = CHINESE_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: text.slice(lastIndex, match.index),
        isChinese: false,
      });
    }
    segments.push({
      text: match[1],
      isChinese: true,
    });
    lastIndex = match.index + match[0].length;
  }
  
  if (lastIndex < text.length) {
    segments.push({
      text: text.slice(lastIndex),
      isChinese: false,
    });
  }
  
  return segments;
}

export function MixedTextWithPinyin({
  text,
  pinyin,
  textSize = 24,
  pinyinSize = 12,
  textStyle,
  pinyinStyle,
  containerStyle,
  showPinyin: showPinyinOverride,
  center = true,
}: MixedTextWithPinyinProps) {
  const { showPinyin: globalShowPinyin } = useLessonSettings();
  const shouldShowPinyin = showPinyinOverride ?? globalShowPinyin;
  
  const segments = splitTextSegments(text);
  const hasChineseSegments = segments.some(s => s.isChinese);
  
  // No Chinese or no pinyin → plain text
  if (!hasChineseSegments || !pinyin) {
    return (
      <Text style={[styles.plainText, { fontSize: textSize }, textStyle]}>
        {text}
      </Text>
    );
  }

  // Calculate pinyin line height for consistent spacing
  const pinyinLineHeight = pinyinSize * 1.4;

  return (
    <View style={[styles.container, center && styles.centered, containerStyle]}>
      <View style={styles.textRow}>
        {segments.map((segment, index) => {
          if (!segment.isChinese) {
            // English text - with invisible pinyin placeholder to match height
            return (
              <View key={index} style={styles.textBlock}>
                <Text style={[styles.englishText, { fontSize: textSize }, textStyle]}>
                  {segment.text}
                </Text>
                {/* Invisible placeholder to match pinyin height */}
                <View style={{ height: pinyinLineHeight + 2 }} />
              </View>
            );
          }
          
          // Chinese text - with pinyin below
          return (
            <View key={index} style={styles.textBlock}>
              <Text style={[styles.chineseText, { fontSize: textSize }, textStyle]}>
                {segment.text}
              </Text>
              <Text 
                style={[
                  styles.pinyinText, 
                  { fontSize: pinyinSize, lineHeight: pinyinLineHeight },
                  pinyinStyle,
                  !shouldShowPinyin && styles.hidden,
                ]}
              >
                {pinyin}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  centered: {
    alignSelf: 'center',
  },
  textRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start', // All blocks align at TOP
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center', // Center content within each block
  },
  englishText: {
    fontWeight: '600',
    color: colors.textPrimary,
  },
  chineseText: {
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pinyinText: {
    fontWeight: '500',
    color: colors.primary,
    textAlign: 'center',
    marginTop: 2,
  },
  plainText: {
    fontWeight: '600',
    color: colors.textPrimary,
  },
  hidden: {
    opacity: 0,
  },
});
