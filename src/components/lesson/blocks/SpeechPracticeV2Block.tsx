/**
 * SpeechPracticeV2Block - Advanced speech practice with comprehensive scoring
 * 
 * Features:
 * - VAD quality gates (rejects noise, silence, gibberish)
 * - MFCC-based sound matching (catches random noises)
 * - Pitch contour comparison with tone scoring
 * - Rhythm matching
 * - Visual pitch overlay
 * - Unlimited retries with continue always visible
 */

import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { SpeechPracticeV2BlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { Play, Pause, Mic, RotateCcw, CheckCircle, XCircle, AlertCircle, Volume2 } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  FadeIn,
} from 'react-native-reanimated';

import { useSpeechPractice, WordScore } from '../../../hooks/useSpeechPractice';
import { PitchVisualizer } from '../PitchVisualizer';

interface SpeechPracticeV2BlockProps {
  data: SpeechPracticeV2BlockContent;
  onNext: () => void;
}

export function SpeechPracticeV2Block({ data, onNext }: SpeechPracticeV2BlockProps) {
  const {
    phase,
    result,
    recordingDuration,
    playReference,
    startRecording,
    stopRecording,
    reset,
  } = useSpeechPractice({
    audioUrl: data.audioUrl,
    audioDurationMs: data.audioDurationMs,
    mfccUrl: data.mfccUrl,
    segments: data.segments || [],
  });

  // Pulse animation when recording
  const pulseScale = useSharedValue(1);
  const isRecording = phase === 'recording';

  useEffect(() => {
    if (isRecording) {
      pulseScale.value = withRepeat(
        withTiming(1.2, { duration: 800 }),
        -1,
        true
      );
    } else {
      pulseScale.value = withTiming(1, { duration: 200 });
    }
  }, [isRecording, pulseScale]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: isRecording ? 0.4 : 0,
  }));

  // Format duration
  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // Get score color
  const getScoreColor = (score: number) => {
    if (score >= 80) return colors.success;
    if (score >= 60) return colors.primary;
    if (score >= 40) return '#D97706';
    return colors.error;
  };

  // Get grade color
  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'S': return '#10B981';
      case 'A': return colors.success;
      case 'B': return colors.primary;
      case 'C': return '#D97706';
      case 'D': return '#F59E0B';
      default: return colors.error;
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // LOADING STATE
  // ═══════════════════════════════════════════════════════════════════════
  
  if (phase === 'loading') {
    return (
      <View style={styles.container}>
        <View style={styles.processingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.processingText}>Preparing audio...</Text>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // PROCESSING STATE
  // ═══════════════════════════════════════════════════════════════════════
  
  if (phase === 'processing') {
    return (
      <View style={styles.container}>
        <View style={styles.processingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.processingText}>Analyzing pronunciation...</Text>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // RESULTS STATE
  // ═══════════════════════════════════════════════════════════════════════
  
  if (phase === 'results' && result) {
    const isHardFail = result.isHardFail;

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.resultsScrollContent}>
        <Animated.View entering={FadeIn} style={styles.resultsCard}>
          {isHardFail ? (
            // Hard fail (VAD/quality issue)
            <>
              <View style={[styles.scoreCircle, { backgroundColor: '#FEF3C7' }]}>
                <AlertCircle size={40} color="#D97706" />
              </View>
              <Text style={styles.softFailTitle}>Let's try again</Text>
              <Text style={styles.softFailMessage}>
                {result.failReason || "We couldn't catch that clearly."}
              </Text>
            </>
          ) : (
            // Normal results
            <>
              {/* Grade Badge */}
              <View style={[styles.gradeBadge, { backgroundColor: getGradeColor(result.grade) }]}>
                <Text style={styles.gradeText}>{result.grade}</Text>
              </View>
              
              {/* Overall Score */}
              <Text style={[styles.scoreText, { color: getScoreColor(result.overall) }]}>
                {result.overall}%
              </Text>
              
              {/* Feedback */}
              <Text style={styles.feedbackText}>{result.feedback}</Text>
              
              {/* Score Breakdown */}
              <View style={styles.scoreBreakdown}>
                <ScoreBar label="Sound" value={result.soundMatch} />
                <ScoreBar label="Tones" value={result.toneAccuracy} />
                <ScoreBar label="Rhythm" value={result.rhythmMatch} />
              </View>
              
              {/* Pitch Visualization */}
              {result.userPitch && (
                <View style={styles.visualizerContainer}>
                  <PitchVisualizer
                    userPitch={result.userPitch}
                    segments={data.segments}
                    durationMs={data.audioDurationMs}
                  />
                </View>
              )}
              
              {/* Per-word results */}
              <View style={styles.wordsContainer}>
                {result.words.map((word, i) => (
                  <WordResult key={i} word={word} />
                ))}
              </View>
              
              {/* Tips */}
              {result.tips && result.tips.length > 0 && (
                <View style={styles.tipsContainer}>
                  {result.tips.map((tip, i) => (
                    <Text key={i} style={styles.tipText}>💡 {tip}</Text>
                  ))}
                </View>
              )}
            </>
          )}

          {/* Actions - Always show Continue */}
          <View style={styles.resultsActions}>
            <TouchableOpacity style={styles.tryAgainBtn} onPress={reset}>
              <RotateCcw size={18} color={colors.primary} />
              <Text style={styles.tryAgainText}>Try Again</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.continueBtn} onPress={onNext}>
              <Text style={styles.continueText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // MAIN PRACTICE VIEW
  // ═══════════════════════════════════════════════════════════════════════
  
  return (
    <View style={styles.container}>
      {/* Content Card */}
      <View style={styles.contentCard}>
        <Text style={styles.instruction}>{data.instruction || 'Listen and repeat'}</Text>
        <Text style={styles.hanzi}>{data.text}</Text>
        <Text style={styles.pinyin}>{data.pinyin}</Text>
        <View style={styles.divider} />
        <Text style={styles.meaning}>{data.meaning}</Text>
      </View>

      {/* Play Reference Button */}
      {data.audioUrl && (
        <TouchableOpacity
          style={styles.playRefBtn}
          onPress={playReference}
          disabled={phase === 'playing' || phase === 'recording'}
        >
          {phase === 'playing' ? (
            <Pause size={20} color={colors.primary} />
          ) : (
            <Volume2 size={20} color={colors.primary} />
          )}
          <Text style={styles.playRefText}>
            {phase === 'playing' ? 'Playing...' : 'Listen to pronunciation'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Record Button - Tap to start, tap to stop */}
      <View style={styles.recordArea}>
        <View style={styles.micWrapper}>
          <Animated.View style={[styles.micPulse, pulseStyle]} />
          
          <TouchableOpacity
            onPress={isRecording ? stopRecording : startRecording}
            disabled={phase === 'playing' || phase === 'processing'}
            style={styles.micButton}
          >
            <LinearGradient
              colors={isRecording ? [colors.error, '#dc2626'] : [colors.primary, '#4338ca']}
              style={styles.micGradient}
            >
              {isRecording ? (
                <View style={styles.stopIcon} />
              ) : (
                <Mic size={32} color="white" />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <Text style={styles.micLabel}>
          {isRecording ? formatDuration(recordingDuration) : 'Tap to Record'}
        </Text>
        
        {isRecording && (
          <Text style={styles.recordingHint}>Tap again to stop</Text>
        )}
      </View>

      {/* Hint */}
      {data.hint && (
        <Text style={styles.hint}>💡 {data.hint}</Text>
      )}
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════

interface ScoreBarProps {
  label: string;
  value: number;
}

function ScoreBar({ label, value }: ScoreBarProps) {
  const getBarColor = (v: number) => {
    if (v >= 80) return colors.success;
    if (v >= 60) return colors.primary;
    if (v >= 40) return '#D97706';
    return colors.error;
  };
  
  return (
    <View style={scoreBarStyles.container}>
      <View style={scoreBarStyles.labelRow}>
        <Text style={scoreBarStyles.label}>{label}</Text>
        <Text style={scoreBarStyles.value}>{value}%</Text>
      </View>
      <View style={scoreBarStyles.barBg}>
        <View 
          style={[
            scoreBarStyles.barFill, 
            { width: `${value}%`, backgroundColor: getBarColor(value) }
          ]} 
        />
      </View>
    </View>
  );
}

const scoreBarStyles = StyleSheet.create({
  container: {
    marginBottom: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  value: {
    fontSize: 13,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  barBg: {
    height: 6,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
});

interface WordResultProps {
  word: WordScore;
}

function WordResult({ word }: WordResultProps) {
  const isLowConfidence = word.confidence === 'low';
  
  return (
    <View style={wordStyles.container}>
      <Text style={wordStyles.hanzi}>{word.word}</Text>
      <View style={[
        wordStyles.badge,
        word.isCorrect ? wordStyles.badgeCorrect : 
        isLowConfidence ? wordStyles.badgeNeutral : wordStyles.badgeIncorrect
      ]}>
        {word.isCorrect ? (
          <CheckCircle size={12} color="#059669" />
        ) : isLowConfidence ? (
          <AlertCircle size={12} color="#9CA3AF" />
        ) : (
          <XCircle size={12} color="#DC2626" />
        )}
        <Text style={[
          wordStyles.badgeText,
          word.isCorrect ? wordStyles.textCorrect : 
          isLowConfidence ? wordStyles.textNeutral : wordStyles.textIncorrect
        ]}>
          {isLowConfidence ? '?' : `${word.similarity}%`}
        </Text>
      </View>
      <Text style={wordStyles.pinyin}>{word.pinyin}</Text>
      {word.feedback && !word.isCorrect && !isLowConfidence && (
        <Text style={wordStyles.feedback}>{word.feedback}</Text>
      )}
    </View>
  );
}

const wordStyles = StyleSheet.create({
  container: {
    alignItems: 'center',
    minWidth: 60,
    marginHorizontal: spacing.sm,
    marginBottom: spacing.md,
  },
  hanzi: {
    fontSize: 28,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    marginBottom: spacing.xs,
  },
  badgeCorrect: {
    backgroundColor: '#D1FAE5',
  },
  badgeIncorrect: {
    backgroundColor: colors.errorLight,
  },
  badgeNeutral: {
    backgroundColor: '#F3F4F6',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  textCorrect: {
    color: '#059669',
  },
  textIncorrect: {
    color: colors.error,
  },
  textNeutral: {
    color: '#9CA3AF',
  },
  pinyin: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  feedback: {
    fontSize: 10,
    color: colors.textTertiary,
    marginTop: 2,
    textAlign: 'center',
  },
});

// ═══════════════════════════════════════════════════════════════════════════
// MAIN STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    paddingTop: spacing.lg,
  },
  resultsScrollContent: {
    paddingBottom: spacing.xl,
  },
  contentCard: {
    backgroundColor: 'white',
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.md,
  },
  instruction: {
    fontSize: 14,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  hanzi: {
    fontSize: 42,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  pinyin: {
    fontSize: 20,
    color: colors.primary,
    fontWeight: '600',
    marginBottom: spacing.lg,
  },
  divider: {
    height: 1,
    width: '40%',
    backgroundColor: colors.border,
    marginBottom: spacing.lg,
  },
  meaning: {
    fontSize: 18,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  playRefBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    padding: spacing.md,
    backgroundColor: `${colors.primary}10`,
    borderRadius: borderRadius.lg,
  },
  playRefText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  recordArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micWrapper: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  micPulse: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: colors.error,
  },
  micButton: {
    ...shadows.lg,
    borderRadius: 50,
  },
  micGradient: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'white',
  },
  stopIcon: {
    width: 24,
    height: 24,
    backgroundColor: 'white',
    borderRadius: 4,
  },
  micLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  recordingHint: {
    fontSize: 13,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  hint: {
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: 'center',
    paddingBottom: spacing.xl,
  },
  processingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  processingText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  resultsCard: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.lg,
  },
  gradeBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  gradeText: {
    fontSize: 24,
    fontWeight: '800',
    color: 'white',
  },
  scoreCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  scoreText: {
    fontSize: 48,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  feedbackText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  softFailTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  softFailMessage: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  scoreBreakdown: {
    width: '100%',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.lg,
  },
  visualizerContainer: {
    width: '100%',
    marginBottom: spacing.lg,
  },
  wordsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  tipsContainer: {
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    width: '100%',
  },
  tipText: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  resultsActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  tryAgainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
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
  continueBtn: {
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    ...shadows.md,
  },
  continueText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
});

export default SpeechPracticeV2Block;
