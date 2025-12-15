import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput } from 'react-native';
import { colors, borderRadius, spacing, shadows } from '../../../theme';
import { ArrowRight } from 'lucide-react-native';

interface TypingViewProps {
  word: { hanzi: string; pinyin: string; meaning: string };
  onNext: () => void;
}

export function TypingView({ word, onNext }: TypingViewProps) {
  const [typedText, setTypedText] = useState('');

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.decoration} />
        <Text style={styles.meaningLarge}>{word.meaning}</Text>
        <Text style={styles.hintText}>Type the Pinyin</Text>
      </View>

      <TextInput
        style={styles.input}
        placeholder="Type here..."
        placeholderTextColor={colors.textTertiary}
        value={typedText}
        onChangeText={setTypedText}
        autoFocus
        autoCapitalize="none"
      />

      <TouchableOpacity 
        style={[styles.submitBtn, typedText.length > 0 ? { opacity: 1 } : { opacity: 0.5 }]}
        onPress={() => {
           setTypedText('');
           onNext();
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.submitText}>Check Answer</Text>
        <ArrowRight size={20} color="white" />
      </TouchableOpacity>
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
    padding: 40,
    alignItems: 'center',
    marginBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
    overflow: 'hidden',
  },
  decoration: {
    position: 'absolute',
    bottom: -30,
    right: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFFBEB', // Amber tint
    opacity: 0.8,
  },
  meaningLarge: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  hintText: {
    fontSize: 16,
    color: colors.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  input: {
    backgroundColor: colors.surface,
    padding: 24,
    borderRadius: borderRadius.xl,
    fontSize: 24,
    borderWidth: 2,
    borderColor: '#E2E8F0',
    marginBottom: spacing.xl,
    color: colors.textPrimary,
    textAlign: 'center',
    ...shadows.sm,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    padding: 20,
    borderRadius: borderRadius.full,
    gap: 8,
    ...shadows.md,
  },
  submitText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '700',
  }
});

