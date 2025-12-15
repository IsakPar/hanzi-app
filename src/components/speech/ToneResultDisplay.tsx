import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius } from '../../theme';
import { Check, X, AlertCircle } from 'lucide-react-native';
import { ToneResult } from '../../types/speech';
import { getToneDescription } from '../../services/speech';

interface ToneResultDisplayProps {
  results: ToneResult[];
}

export function ToneResultDisplay({ results }: ToneResultDisplayProps) {
  return (
    <View style={styles.container}>
      {results.map((result, index) => (
        <View key={index} style={styles.wordContainer}>
          {/* Word */}
          <Text style={styles.word}>{result.word}</Text>
          
          {/* Score/Status */}
          <View style={[
            styles.statusBadge,
            result.isCorrect ? styles.statusCorrect : 
            result.confidence === 'low' ? styles.statusUnclear : styles.statusIncorrect
          ]}>
            {result.isCorrect ? (
              <Check size={14} color="#059669" />
            ) : result.confidence === 'low' ? (
              <AlertCircle size={14} color="#D97706" />
            ) : (
              <X size={14} color="#DC2626" />
            )}
            <Text style={[
              styles.statusText,
              result.isCorrect ? styles.statusTextCorrect :
              result.confidence === 'low' ? styles.statusTextUnclear : styles.statusTextIncorrect
            ]}>
              {result.confidence === 'low' ? '?' : `${result.similarity}%`}
            </Text>
          </View>
          
          {/* Pinyin */}
          <Text style={styles.pinyin}>{result.pinyin}</Text>
          
          {/* Tone info */}
          {!result.isCorrect && result.detectedTone !== null && result.confidence !== 'low' && (
            <Text style={styles.toneInfo}>
              tone {result.detectedTone}→{result.expectedTone}
            </Text>
          )}
          {result.confidence === 'low' && (
            <Text style={styles.toneInfo}>unclear</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing.md,
  },
  wordContainer: {
    alignItems: 'center',
    minWidth: 70,
  },
  word: {
    fontSize: 32,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: spacing.xs,
  },
  statusCorrect: {
    backgroundColor: '#D1FAE5', // Emerald 100
  },
  statusIncorrect: {
    backgroundColor: '#FEE2E2', // Red 100
  },
  statusUnclear: {
    backgroundColor: '#FEF3C7', // Amber 100
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusTextCorrect: {
    color: '#059669', // Emerald 600
  },
  statusTextIncorrect: {
    color: '#DC2626', // Red 600
  },
  statusTextUnclear: {
    color: '#D97706', // Amber 600
  },
  pinyin: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  toneInfo: {
    fontSize: 11,
    color: colors.textTertiary,
    marginTop: 2,
  },
});

