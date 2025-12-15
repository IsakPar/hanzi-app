import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import { RotateCcw, ArrowRight, AlertTriangle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, SlideInUp } from 'react-native-reanimated';
import { SpeechResult } from '../../types/speech';
import { ToneResultDisplay } from './ToneResultDisplay';
import { getPerformanceLabel, generateTips } from '../../services/speech';

interface SpeechScoreDisplayProps {
  result: SpeechResult;
  onTryAgain: () => void;
  onContinue: () => void;
}

export function SpeechScoreDisplay({
  result,
  onTryAgain,
  onContinue,
}: SpeechScoreDisplayProps) {
  const tips = generateTips(result);
  const performanceLabel = getPerformanceLabel(result.overallScore);
  
  // Determine gradient colors based on score
  const getGradientColors = (): [string, string] => {
    if (result.overallScore >= 80) return ['#D1FAE5', '#A7F3D0']; // Green
    if (result.overallScore >= 60) return ['#DBEAFE', '#BFDBFE']; // Blue
    if (result.overallScore >= 40) return ['#FEF3C7', '#FDE68A']; // Yellow
    return ['#FEE2E2', '#FECACA']; // Red
  };
  
  const getScoreColor = (): string => {
    if (result.overallScore >= 80) return '#059669';
    if (result.overallScore >= 60) return '#2563EB';
    if (result.overallScore >= 40) return '#D97706';
    return '#DC2626';
  };
  
  // Low confidence soft fail view
  if (result.confidence === 'low') {
    return (
      <Animated.View 
        entering={FadeIn.duration(300)}
        style={styles.container}
      >
        <View style={styles.softFailCard}>
          <LinearGradient
            colors={['#FEF3C7', '#FDE68A']}
            style={styles.headerGradient}
          >
            <View style={styles.softFailIcon}>
              <AlertTriangle size={32} color="#D97706" />
            </View>
          </LinearGradient>
          
          <View style={styles.content}>
            <Text style={styles.softFailTitle}>Hmm, let's try again</Text>
            <Text style={styles.softFailMessage}>
              We couldn't quite catch that clearly.
            </Text>
            
            <View style={styles.tipsList}>
              <Text style={styles.tipsLabel}>💡 Tips:</Text>
              <Text style={styles.tipItem}>• Find a quieter environment</Text>
              <Text style={styles.tipItem}>• Hold the phone closer</Text>
              <Text style={styles.tipItem}>• Speak a bit louder</Text>
            </View>
            
            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.tryAgainBtnPrimary}
                onPress={onTryAgain}
                activeOpacity={0.8}
              >
                <RotateCcw size={18} color="white" />
                <Text style={styles.tryAgainTextPrimary}>Try Again</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.skipBtn}
                onPress={onContinue}
                activeOpacity={0.8}
              >
                <Text style={styles.skipText}>Skip</Text>
                <ArrowRight size={16} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  }
  
  return (
    <Animated.View 
      entering={SlideInUp.duration(400)}
      style={styles.container}
    >
      <View style={styles.card}>
        {/* Score Header */}
        <LinearGradient
          colors={getGradientColors()}
          style={styles.headerGradient}
        >
          <Text style={styles.performanceLabel}>{performanceLabel}</Text>
          <Text style={[styles.score, { color: getScoreColor() }]}>
            {result.overallScore}%
          </Text>
          
          {/* Progress bar */}
          <View style={styles.progressTrack}>
            <View 
              style={[
                styles.progressFill, 
                { width: `${result.overallScore}%`, backgroundColor: getScoreColor() }
              ]} 
            />
          </View>
        </LinearGradient>
        
        {/* Per-word Results */}
        <View style={styles.content}>
          <Text style={styles.sectionLabel}>Your Pronunciation</Text>
          <ToneResultDisplay results={result.toneResults} />
          
          {/* Tips */}
          {tips.length > 0 && (
            <View style={styles.tipsContainer}>
              <Text style={styles.tipsLabel}>💡 Tips</Text>
              {tips.map((tip, i) => (
                <Text key={i} style={styles.tipItem}>• {tip}</Text>
              ))}
            </View>
          )}
          
          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.tryAgainBtn}
              onPress={onTryAgain}
              activeOpacity={0.8}
            >
              <RotateCcw size={18} color={colors.primary} />
              <Text style={styles.tryAgainText}>Try Again</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={styles.continueBtn}
              onPress={onContinue}
              activeOpacity={0.8}
            >
              <Text style={styles.continueText}>Continue</Text>
              <ArrowRight size={18} color="white" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    ...shadows.lg,
  },
  softFailCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    ...shadows.lg,
  },
  headerGradient: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  performanceLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  score: {
    fontSize: 56,
    fontWeight: '800',
    marginBottom: spacing.md,
  },
  progressTrack: {
    width: '80%',
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  content: {
    padding: spacing.xl,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  tipsContainer: {
    backgroundColor: colors.surfaceHighlight,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.lg,
  },
  tipsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  tipsList: {
    backgroundColor: colors.surfaceHighlight,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  tipItem: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  tryAgainBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tryAgainText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  tryAgainBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: borderRadius.full,
    backgroundColor: '#D97706',
    ...shadows.md,
  },
  tryAgainTextPrimary: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
  continueBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    ...shadows.md,
  },
  continueText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textTertiary,
  },
  softFailIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'white',
  },
  softFailTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  softFailMessage: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
});

