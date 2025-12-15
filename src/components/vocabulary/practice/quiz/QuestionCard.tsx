import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing } from '../../../../theme';

interface QuestionCardProps {
  hanzi: string;
  pinyin: string;
}

export function QuestionCard({ hanzi, pinyin }: QuestionCardProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.hanzi}>{hanzi}</Text>
      <Text style={styles.pinyin}>{pinyin}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginBottom: spacing.xl,
    padding: spacing.xl,
  },
  hanzi: {
    fontSize: 64,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  pinyin: {
    fontSize: 24,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});

