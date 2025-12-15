import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, borderRadius, spacing, shadows } from '../../../theme';
import { Check, X } from 'lucide-react-native';

interface QuizViewProps {
  word: { hanzi: string; pinyin: string; meaning: string; options: string[] };
  onNext: () => void;
}

export function QuizView({ word, onNext }: QuizViewProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.decoration} />
        <Text style={styles.hanziLarge}>{word.hanzi}</Text>
        <Text style={styles.pinyinMedium}>{word.pinyin}</Text>
      </View>

      <View style={styles.optionsGrid}>
        {word.options.map((opt, i) => {
          const isSelected = selectedOption === opt;
          const isRight = opt === word.meaning;
          
          let bg = colors.surface;
          let border = colors.border;
          let textCol = colors.textPrimary;
          
          if (isSelected) {
            if (isRight) {
               bg = '#ECFDF5'; border = '#10B981'; textCol = '#065F46';
            } else {
               bg = '#FEF2F2'; border = '#EF4444'; textCol = '#991B1B';
            }
          }

          return (
            <TouchableOpacity 
              key={i} 
              style={[styles.optionBtn, { backgroundColor: bg, borderColor: border }]}
              onPress={() => {
                setSelectedOption(opt);
                setTimeout(() => {
                  setSelectedOption(null);
                  onNext();
                }, 800); 
              }}
              disabled={!!selectedOption}
              activeOpacity={0.8}
            >
              <Text style={[styles.optionText, { color: textCol }, isSelected && { fontWeight: '700' }]}>{opt}</Text>
              {isSelected && (
                isRight ? <Check size={20} color="#10B981" /> : <X size={20} color="#EF4444" />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
    overflow: 'hidden',
    position: 'relative',
  },
  decoration: {
    position: 'absolute',
    top: -30,
    left: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#ECFDF5', // Emerald tint
    opacity: 0.6,
  },
  hanziLarge: {
    fontSize: 64,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  pinyinMedium: {
    fontSize: 24,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  optionsGrid: {
    gap: spacing.md,
  },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderRadius: borderRadius.xl, // Rounder buttons
    borderWidth: 1,
    backgroundColor: colors.surface,
    ...shadows.sm,
  },
  optionText: {
    fontSize: 18,
    color: colors.textPrimary,
    fontWeight: '500',
  },
});

