/**
 * ScoreDisplay Component
 * 
 * Shows writing practice results with breakdown and tips.
 * Always encouraging - never shows "fail" state.
 */

import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  FadeIn, 
  SlideInUp,
  useAnimatedStyle,
  withSpring,
  useSharedValue,
} from 'react-native-reanimated';
import { RotateCcw, ArrowRight, CheckCircle } from 'lucide-react-native';
import type { WritingResult } from '../../types/handwriting';
import { getPerformanceLabel } from '../../services/handwriting/scoring-engine';
import { colors, borderRadius, shadows, spacing, typography } from '../../theme';

// ============================================
// Types
// ============================================

interface ScoreDisplayProps {
  result: WritingResult;
  onTryAgain: () => void;
  onContinue: () => void;
}

// ============================================
// Score Circle Component
// ============================================

function ScoreCircle({ score }: { score: number }) {
  const { label, emoji, color } = getPerformanceLabel(score);
  const animatedScale = useSharedValue(0.8);
  
  React.useEffect(() => {
    animatedScale.value = withSpring(1, { damping: 12 });
  }, [animatedScale]);
  
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: animatedScale.value }],
  }));
  
  return (
    <Animated.View style={[styles.scoreCircle, animatedStyle]}>
      <LinearGradient
        colors={[color, `${color}CC`]}
        style={styles.scoreGradient}
      >
        <Text style={styles.scoreEmoji}>{emoji}</Text>
        <Text style={styles.scoreNumber}>{score}</Text>
        <Text style={styles.scoreLabel}>{label}</Text>
      </LinearGradient>
    </Animated.View>
  );
}

// ============================================
// Progress Bar Component
// ============================================

function ProgressBar({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={styles.progressRow}>
      <Text style={styles.progressLabel}>{label}</Text>
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBarFill, { width: `${value}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.progressValue}>{value}%</Text>
    </View>
  );
}

// ============================================
// Stroke Breakdown Component
// ============================================

function StrokeBreakdown({ result }: { result: WritingResult }) {
  const { strokeScores, totalStrokes } = result;
  const correctOrder = strokeScores.filter(s => s.orderCorrect).length;
  const correctDirection = strokeScores.filter(s => s.directionCorrect).length;
  
  return (
    <View style={styles.breakdownContainer}>
      <View style={styles.breakdownRow}>
        <Text style={styles.breakdownLabel}>Stroke Order</Text>
        <View style={styles.dotsContainer}>
          {Array.from({ length: totalStrokes }).map((_, i) => {
            const score = strokeScores[i];
            const isCorrect = score?.orderCorrect ?? false;
            return (
              <View 
                key={i} 
                style={[
                  styles.dot, 
                  isCorrect ? styles.dotCorrect : styles.dotIncorrect
                ]} 
              />
            );
          })}
        </View>
        <Text style={styles.breakdownCount}>{correctOrder}/{totalStrokes}</Text>
      </View>
      
      <View style={styles.breakdownRow}>
        <Text style={styles.breakdownLabel}>Direction</Text>
        <View style={styles.dotsContainer}>
          {Array.from({ length: totalStrokes }).map((_, i) => {
            const score = strokeScores[i];
            const isCorrect = score?.directionCorrect ?? false;
            return (
              <View 
                key={i} 
                style={[
                  styles.dot, 
                  isCorrect ? styles.dotCorrect : styles.dotIncorrect
                ]} 
              />
            );
          })}
        </View>
        <Text style={styles.breakdownCount}>{correctDirection}/{totalStrokes}</Text>
      </View>
    </View>
  );
}

// ============================================
// Tips Component
// ============================================

function Tips({ tips }: { tips: string[] }) {
  if (tips.length === 0) return null;
  
  return (
    <View style={styles.tipsContainer}>
      {tips.map((tip, index) => (
        <Animated.View 
          key={index}
          entering={FadeIn.delay(300 + index * 100)}
          style={styles.tipRow}
        >
          <Text style={styles.tipIcon}>💡</Text>
          <Text style={styles.tipText}>{tip}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

// ============================================
// Main Component
// ============================================

export function ScoreDisplay({
  result,
  onTryAgain,
  onContinue,
}: ScoreDisplayProps) {
  return (
    <Animated.View 
      entering={FadeIn.duration(300)}
      style={styles.container}
    >
      {/* Character Display */}
      <View style={styles.characterContainer}>
        <Text style={styles.characterText}>{result.character}</Text>
      </View>
      
      {/* Score Circle */}
      <Animated.View entering={SlideInUp.delay(100)}>
        <ScoreCircle score={result.score} />
      </Animated.View>
      
      {/* Score Breakdown */}
      <Animated.View entering={SlideInUp.delay(200)} style={styles.section}>
        <StrokeBreakdown result={result} />
      </Animated.View>
      
      {/* Progress Bars */}
      <Animated.View entering={SlideInUp.delay(300)} style={styles.section}>
        <ProgressBar 
          value={result.orderScore} 
          label="Order" 
          color={colors.info} 
        />
        <ProgressBar 
          value={result.directionScore} 
          label="Direction" 
          color={colors.accent} 
        />
        <ProgressBar 
          value={result.accuracyScore} 
          label="Accuracy" 
          color={colors.success} 
        />
      </Animated.View>
      
      {/* Tips */}
      <Tips tips={result.tips} />
      
      {/* Action Buttons */}
      <Animated.View entering={SlideInUp.delay(400)} style={styles.buttonsContainer}>
        <TouchableOpacity 
          style={[styles.button, styles.secondaryButton]}
          onPress={onTryAgain}
        >
          <RotateCcw size={20} color={colors.textSecondary} />
          <Text style={styles.secondaryButtonText}>Try Again</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.button, styles.primaryButton]}
          onPress={onContinue}
        >
          <Text style={styles.primaryButtonText}>Continue</Text>
          <ArrowRight size={20} color={colors.textInverted} />
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
  },
  characterContainer: {
    marginBottom: spacing.md,
  },
  characterText: {
    fontSize: 48,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  scoreCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    overflow: 'hidden',
    ...shadows.lg,
    marginBottom: spacing.lg,
  },
  scoreGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreEmoji: {
    fontSize: 24,
    marginBottom: 4,
  },
  scoreNumber: {
    fontSize: 48,
    fontWeight: '800',
    color: colors.textInverted,
  },
  scoreLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textInverted,
    opacity: 0.9,
  },
  section: {
    width: '100%',
    marginBottom: spacing.lg,
  },
  breakdownContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    ...shadows.sm,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  breakdownLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  dotsContainer: {
    flexDirection: 'row',
    gap: 6,
    marginRight: spacing.md,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  dotCorrect: {
    backgroundColor: colors.success,
  },
  dotIncorrect: {
    backgroundColor: colors.border,
  },
  breakdownCount: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    minWidth: 40,
    textAlign: 'right',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  progressLabel: {
    width: 80,
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  progressBarContainer: {
    flex: 1,
    height: 8,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 4,
    overflow: 'hidden',
    marginHorizontal: spacing.sm,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressValue: {
    width: 40,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'right',
  },
  tipsContainer: {
    width: '100%',
    marginBottom: spacing.lg,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.sm,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  tipIcon: {
    fontSize: 16,
    marginRight: spacing.sm,
  },
  tipText: {
    flex: 1,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  buttonsContainer: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 'auto',
    paddingTop: spacing.lg,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    ...shadows.md,
  },
  secondaryButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textInverted,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});

export default ScoreDisplay;

