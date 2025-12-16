/**
 * SpeechPracticeV2Block - Simple Offline Tone Scoring
 * 
 * Based on the PRD:
 * - Pure pitch-based tone scoring
 * - Pass/fail with one actionable tip
 * - No complex breakdowns or graphs
 * - Fast, deterministic, offline
 * 
 * Smart Layer Integration:
 * - Tracked separately via useSpeechTracking (beta feature)
 * - Doesn't affect main vocab metrics (weight: 0)
 * - Records for analytics and future improvement
 */

import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SpeechPracticeV2BlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { Mic, RotateCcw, CheckCircle, XCircle, Volume2, Square } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  FadeIn,
} from 'react-native-reanimated';

import { useSpeechPractice } from '../../../hooks/useSpeechPractice';
import { useSpeechTracking } from '../../../hooks/useSpeechTracking';

interface SpeechPracticeV2BlockProps {
  data: SpeechPracticeV2BlockContent;
  onNext: () => void;
  /** Lesson ID for tracking - passed from LessonRenderer */
  lessonId?: string;
}

export function SpeechPracticeV2Block({ data, onNext, lessonId }: SpeechPracticeV2BlockProps) {
  const {
    phase,
    result,
    recordingDuration,
    attempts,
    error,
    playReference,
    startRecording,
    stopRecording,
    retry,
  } = useSpeechPractice({
    text: data.text,
    pinyin: data.pinyin,
    segments: data.segments || [],
    audioUrl: data.audioUrl,
  });

  // Speech tracking for Smart Layer (beta - tracked separately)
  const { trackSpeechResult } = useSpeechTracking(lessonId || data.id || 'unknown');
  const hasTrackedResult = useRef(false);

  // Track result when we get one (only once per result)
  useEffect(() => {
    if (phase === 'results' && result && !hasTrackedResult.current) {
      hasTrackedResult.current = true;
      
      trackSpeechResult({
        targetText: data.text,
        score: result.score,
        passed: result.passed,
        durationMs: recordingDuration,
        attemptNumber: attempts,
        feedback: {
          grade: result.passed ? 'pass' : 'fail',
          feedbackKey: result.feedbackKey,
          perSyllableScores: result.syllableScores,
        },
      });
    }
    
    // Reset tracking flag when user retries
    if (phase === 'ready') {
      hasTrackedResult.current = false;
    }
  }, [phase, result, data.text, recordingDuration, attempts, trackSpeechResult]);

  // Pulse animation when recording
  const pulseScale = useSharedValue(1);
  const isRecording = phase === 'recording';

  useEffect(() => {
    if (isRecording) {
      pulseScale.value = withRepeat(
        withTiming(1.3, { duration: 600 }),
        -1,
        true
      );
    } else {
      pulseScale.value = withTiming(1, { duration: 200 });
    }
  }, [isRecording, pulseScale]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
    opacity: isRecording ? 0.3 : 0,
  }));

  // Format duration
  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    return `${seconds}s`;
  };

  // ═══════════════════════════════════════════════════════════════════════
  // LOADING STATE
  // ═══════════════════════════════════════════════════════════════════════
  
  if (phase === 'loading') {
    return (
      <View style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Preparing...</Text>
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
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Checking pronunciation...</Text>
        </View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // RESULTS STATE
  // ═══════════════════════════════════════════════════════════════════════
  
  if (phase === 'results' && result) {
    return (
      <View style={styles.container}>
        <Animated.View entering={FadeIn} style={styles.resultsCard}>
          {/* Result Icon */}
          <View style={[
            styles.resultIcon, 
            { backgroundColor: result.passed ? '#D1FAE5' : '#FEE2E2' }
          ]}>
            {result.passed ? (
              <CheckCircle size={48} color="#10B981" />
            ) : (
              <XCircle size={48} color="#EF4444" />
            )}
          </View>
          
          {/* Result Title */}
          <Text style={[
            styles.resultTitle,
            { color: result.passed ? '#10B981' : '#EF4444' }
          ]}>
            {result.passed ? 'Great job!' : 'Try again'}
          </Text>
          
          {/* Score */}
          <Text style={styles.scoreText}>{result.score}%</Text>
          
          {/* Feedback - Single actionable message */}
          <View style={styles.feedbackBox}>
            <Text style={styles.feedbackText}>{result.feedback}</Text>
          </View>
          
          {/* Tone breakdown (simple) */}
          {result.syllableScores.length > 1 && (
            <View style={styles.syllableRow}>
              {data.segments?.map((seg, i) => (
                <View key={i} style={styles.syllableItem}>
                  <Text style={styles.syllableChar}>{seg.word}</Text>
                  <Text style={[
                    styles.syllableScore,
                    { color: result.syllableScores[i] >= 70 ? '#10B981' : '#EF4444' }
                  ]}>
                    {result.syllableScores[i]}%
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Actions */}
          <View style={styles.actionsRow}>
            <TouchableOpacity style={styles.retryBtn} onPress={retry}>
              <RotateCcw size={18} color={colors.primary} />
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.continueBtn, result.passed && styles.continueBtnSuccess]} 
              onPress={onNext}
            >
              <Text style={styles.continueText}>
                {result.passed ? 'Continue' : 'Skip'}
              </Text>
            </TouchableOpacity>
          </View>
          
          {/* Attempt counter */}
          {attempts > 1 && (
            <Text style={styles.attemptText}>Attempt {attempts}</Text>
          )}
        </Animated.View>
      </View>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // MAIN PRACTICE VIEW (Ready / Recording / Playing)
  // ═══════════════════════════════════════════════════════════════════════
  
  return (
    <View style={styles.container}>
      {/* Content Card */}
      <View style={styles.contentCard}>
        <Text style={styles.instruction}>
          {data.instruction || 'Listen and repeat'}
        </Text>
        
        <Text style={styles.hanzi}>{data.text}</Text>
        <Text style={styles.pinyin}>{data.pinyin}</Text>
        
        {data.meaning && (
          <>
            <View style={styles.divider} />
            <Text style={styles.meaning}>{data.meaning}</Text>
          </>
        )}
      </View>

      {/* Play Reference Button */}
      {data.audioUrl && (
        <TouchableOpacity
          style={[
            styles.listenBtn,
            phase === 'playing' && styles.listenBtnActive
          ]}
          onPress={playReference}
          disabled={phase === 'playing' || isRecording}
        >
          <Volume2 size={20} color={phase === 'playing' ? '#fff' : colors.primary} />
          <Text style={[
            styles.listenText,
            phase === 'playing' && styles.listenTextActive
          ]}>
            {phase === 'playing' ? 'Playing...' : 'Listen'}
          </Text>
        </TouchableOpacity>
      )}

      {/* Record Button */}
      <View style={styles.recordSection}>
        <View style={styles.recordButtonWrapper}>
          {/* Pulse animation */}
          <Animated.View style={[styles.pulseRing, pulseStyle]} />
          
          <TouchableOpacity
            style={[
              styles.recordBtn,
              isRecording && styles.recordBtnActive
            ]}
            onPress={isRecording ? stopRecording : startRecording}
            disabled={phase === 'playing' || phase === 'processing'}
          >
            <LinearGradient
              colors={isRecording ? ['#EF4444', '#DC2626'] : [colors.primary, '#7C3AED']}
              style={styles.recordBtnGradient}
            >
              {isRecording ? (
                <Square size={32} color="#fff" fill="#fff" />
              ) : (
                <Mic size={32} color="#fff" />
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
        
        {/* Recording hint */}
        <Text style={styles.recordHint}>
          {isRecording 
            ? `Recording... ${formatDuration(recordingDuration)}` 
            : 'Tap to speak'}
        </Text>
      </View>

      {/* Error message */}
      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Continue button (always visible) */}
      <TouchableOpacity style={styles.skipBtn} onPress={onNext}>
        <Text style={styles.skipText}>Skip for now</Text>
      </TouchableOpacity>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
  },
  
  // Content Card
  contentCard: {
    backgroundColor: '#fff',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.medium,
  },
  
  instruction: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  
  hanzi: {
    fontSize: 48,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  
  pinyin: {
    fontSize: 20,
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  
  divider: {
    width: 60,
    height: 2,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  
  meaning: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  
  // Listen Button
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3E8FF',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    marginTop: spacing.lg,
    alignSelf: 'center',
  },
  
  listenBtnActive: {
    backgroundColor: colors.primary,
  },
  
  listenText: {
    marginLeft: spacing.xs,
    fontSize: 16,
    fontWeight: '500',
    color: colors.primary,
  },
  
  listenTextActive: {
    color: '#fff',
  },
  
  // Record Section
  recordSection: {
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  
  recordButtonWrapper: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  pulseRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primary,
  },
  
  recordBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
    ...shadows.large,
  },
  
  recordBtnActive: {
    // Styling handled by gradient colors
  },
  
  recordBtnGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  recordHint: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.textSecondary,
  },
  
  // Error
  errorBox: {
    backgroundColor: '#FEE2E2',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.md,
  },
  
  errorText: {
    color: '#EF4444',
    fontSize: 14,
    textAlign: 'center',
  },
  
  // Skip
  skipBtn: {
    marginTop: spacing.lg,
    alignSelf: 'center',
  },
  
  skipText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  
  // Results
  resultsCard: {
    backgroundColor: '#fff',
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.medium,
  },
  
  resultIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  
  resultTitle: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  
  scoreText: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  
  feedbackBox: {
    backgroundColor: '#F3F4F6',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
  },
  
  feedbackText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  
  syllableRow: {
    flexDirection: 'row',
    marginBottom: spacing.lg,
  },
  
  syllableItem: {
    alignItems: 'center',
    marginHorizontal: spacing.md,
  },
  
  syllableChar: {
    fontSize: 28,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  
  syllableScore: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: spacing.xs,
  },
  
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
  },
  
  retryText: {
    marginLeft: spacing.xs,
    fontSize: 16,
    fontWeight: '500',
    color: colors.primary,
  },
  
  continueBtn: {
    backgroundColor: colors.textSecondary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.full,
  },
  
  continueBtnSuccess: {
    backgroundColor: '#10B981',
  },
  
  continueText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  
  attemptText: {
    marginTop: spacing.md,
    fontSize: 12,
    color: colors.textSecondary,
  },
});
