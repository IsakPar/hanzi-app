/**
 * ChineseText - Renders Chinese characters with optional pinyin
 * 
 * Respects the global pinyin setting from LessonSettingsContext.
 * Pinyin should be provided directly from lesson data.
 */

import React from 'react';
import { View, Text, StyleSheet, TextStyle, ViewStyle } from 'react-native';
import { colors, spacing, typography } from '../../theme';
import { useLessonSettings } from '../../context/LessonSettingsContext';
import { containsChinese } from '../../utils/chineseText';

interface ChineseTextProps {
  text: string;
  pinyin?: string; // Pinyin from lesson data
  hanziStyle?: TextStyle;
  pinyinStyle?: TextStyle;
  containerStyle?: ViewStyle;
  // Override global setting if needed
  showPinyin?: boolean;
  // Center alignment option
  center?: boolean;
}

export function ChineseText({
  text,
  pinyin,
  hanziStyle,
  pinyinStyle,
  containerStyle,
  showPinyin: showPinyinOverride,
  center = false,
}: ChineseTextProps) {
  const { showPinyin: globalShowPinyin } = useLessonSettings();
  
  const shouldShowPinyin = showPinyinOverride ?? globalShowPinyin;
  const hasChinese = containsChinese(text);
  
  // If not Chinese or no pinyin data, just render plain text
  if (!hasChinese || !pinyin) {
    return (
      <Text style={[styles.defaultHanzi, hanziStyle]}>
        {text}
      </Text>
    );
  }
  
  // Always render pinyin but use opacity to show/hide (prevents layout shift)
  return (
    <View style={[styles.container, center && styles.centered, containerStyle]}>
      <Text style={[styles.defaultHanzi, hanziStyle]}>
        {text}
      </Text>
      <Text style={[styles.defaultPinyin, pinyinStyle, !shouldShowPinyin && styles.hidden]}>
        {pinyin}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
  },
  centered: {
    alignItems: 'center',
  },
  defaultHanzi: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.textPrimary,
  },
  defaultPinyin: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
  },
  hidden: {
    opacity: 0,
  },
});

