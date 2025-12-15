import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { ArrowRight, Check, X } from 'lucide-react-native';
import type { TypingResult, PracticeWord } from '../../../types/practice';

interface TypingModeProps {
  word: PracticeWord;
  onResult: (result: TypingResult) => void;
  disabled?: boolean;
}

/**
 * Normalize pinyin for comparison (lowercase, remove spaces/tones)
 */
function normalizePinyin(pinyin: string): string {
  return pinyin
    .toLowerCase()
    .replace(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/g, (char) => {
      const map: Record<string, string> = {
        'ā': 'a', 'á': 'a', 'ǎ': 'a', 'à': 'a',
        'ē': 'e', 'é': 'e', 'ě': 'e', 'è': 'e',
        'ī': 'i', 'í': 'i', 'ǐ': 'i', 'ì': 'i',
        'ō': 'o', 'ó': 'o', 'ǒ': 'o', 'ò': 'o',
        'ū': 'u', 'ú': 'u', 'ǔ': 'u', 'ù': 'u',
        'ǖ': 'v', 'ǘ': 'v', 'ǚ': 'v', 'ǜ': 'v',
      };
      return map[char] || char;
    })
    .replace(/\s+/g, '')
    .trim();
}

export function TypingMode({ word, onResult, disabled = false }: TypingModeProps) {
  const [text, setText] = useState('');
  const [showResult, setShowResult] = useState<'correct' | 'incorrect' | null>(null);
  const cardStartTimeRef = useRef<number>(Date.now());

  // Reset state when word changes
  useEffect(() => {
    setText('');
    setShowResult(null);
    cardStartTimeRef.current = Date.now();
  }, [word.id]);

  const handleSubmit = () => {
    if (disabled || !text.trim() || showResult) return;

    const userAnswer = normalizePinyin(text);
    const correctAnswer = normalizePinyin(word.pinyin);
    const isCorrect = userAnswer === correctAnswer;

    setShowResult(isCorrect ? 'correct' : 'incorrect');

    // Auto-advance after showing result
    setTimeout(() => {
      const durationMs = Date.now() - cardStartTimeRef.current;
      onResult({
        kind: 'typing',
        correct: isCorrect,
        durationMs,
      });
    }, 1000);
  };

  const inputBorderColor = showResult === 'correct' 
    ? '#10B981' 
    : showResult === 'incorrect' 
    ? '#EF4444' 
    : colors.border;

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.promptContainer}>
        <Text style={styles.label}>Type the pinyin for:</Text>
        <Text style={styles.promptText}>{word.hanzi}</Text>
        <Text style={styles.meaningHint}>{word.meaning}</Text>
        <View style={styles.divider} />
      </View>

      <View style={styles.inputContainer}>
        <TextInput
          style={[styles.input, { borderColor: inputBorderColor }]}
          placeholder="Type pinyin..."
          placeholderTextColor={colors.textTertiary}
          value={text}
          onChangeText={setText}
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          editable={!disabled && !showResult}
          onSubmitEditing={handleSubmit}
        />
        
        {showResult ? (
          <View style={[
            styles.resultIcon, 
            showResult === 'correct' ? styles.correctIcon : styles.incorrectIcon
          ]}>
            {showResult === 'correct' ? (
              <Check size={24} color="white" />
            ) : (
              <X size={24} color="white" />
            )}
          </View>
        ) : (
          <TouchableOpacity 
            style={[styles.submitBtn, (!text.trim() || disabled) && styles.disabledBtn]} 
            onPress={handleSubmit}
            disabled={!text.trim() || disabled}
          >
            <ArrowRight size={24} color="white" />
          </TouchableOpacity>
        )}
      </View>

      {showResult === 'incorrect' && (
        <View style={styles.correctionContainer}>
          <Text style={styles.correctionLabel}>Correct answer:</Text>
          <Text style={styles.correctionText}>{word.pinyin}</Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 60,
  },
  promptContainer: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  label: {
    fontSize: 14,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontWeight: '700',
    marginBottom: spacing.md,
  },
  promptText: {
    fontSize: 64,
    color: colors.textPrimary,
    fontWeight: '800',
    textAlign: 'center',
  },
  meaningHint: {
    fontSize: 18,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  divider: {
    width: 40,
    height: 4,
    backgroundColor: colors.primary,
    borderRadius: 2,
    marginTop: spacing.lg,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    fontSize: 20,
    color: colors.textPrimary,
    ...shadows.sm,
  },
  submitBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  disabledBtn: {
    backgroundColor: colors.textTertiary,
    opacity: 0.5,
  },
  resultIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  correctIcon: {
    backgroundColor: '#10B981',
  },
  incorrectIcon: {
    backgroundColor: '#EF4444',
  },
  correctionContainer: {
    marginTop: spacing.lg,
    alignItems: 'center',
  },
  correctionLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  correctionText: {
    fontSize: 24,
    color: colors.primary,
    fontWeight: '700',
  },
});

