/**
 * BlockHeader - Standardized header for all lesson blocks
 * 
 * Provides consistent visual structure:
 * - Icon (optional)
 * - Title
 * - Subtitle/hint
 * - Audio button (optional)
 * - Pinyin toggle (optional, uses global setting)
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { colors, spacing } from '../../theme';
import { useLessonSettings } from '../../context/LessonSettingsContext';
import { LucideIcon } from 'lucide-react-native';
import { PlayAudioButton } from './PlayAudioButton';

interface BlockHeaderProps {
  icon?: LucideIcon;
  iconColor?: string;
  title: string;
  subtitle?: string;
  hint?: string; // Additional hint text in a card style
  audioUrl?: string; // Audio to play for this block's content
  showPinyinToggle?: boolean;
}

export function BlockHeader({
  icon: Icon,
  iconColor = colors.primary,
  title,
  subtitle,
  hint,
  audioUrl,
  showPinyinToggle = false,
}: BlockHeaderProps) {
  const { showPinyin, togglePinyin } = useLessonSettings();

  return (
    <View style={styles.container}>
      {/* Icon + Title row */}
      <View style={styles.titleRow}>
        <View style={styles.titleContent}>
          {Icon && (
            <View style={[styles.iconBadge, { backgroundColor: `${iconColor}15` }]}>
              <Icon size={24} color={iconColor} />
            </View>
          )}
          <View style={styles.textContainer}>
            <Text style={styles.title}>{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
        </View>
        
        {/* Right side controls */}
        <View style={styles.controls}>
          {audioUrl && (
            <PlayAudioButton audioUrl={audioUrl} size="sm" />
          )}
          {showPinyinToggle && (
            <TouchableOpacity
              onPress={togglePinyin}
              style={styles.pinyinToggle}
              activeOpacity={0.7}
            >
              {showPinyin ? (
                <Eye size={20} color={colors.primary} />
              ) : (
                <EyeOff size={20} color={colors.textTertiary} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Hint card */}
      {hint && (
        <View style={styles.hintCard}>
          <Text style={styles.hintText}>{hint}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  titleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pinyinToggle: {
    padding: spacing.sm,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 12,
  },
  hintCard: {
    marginTop: spacing.md,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  hintText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
});

