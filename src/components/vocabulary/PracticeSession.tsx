import React, { useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { colors, spacing, borderRadius } from '../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import { PracticeHeader } from './practice/PracticeHeader';
import { ExitConfirmation } from './practice/ExitConfirmation';
import { FlashcardMode } from './practice/FlashcardMode';
import QuizMode from './practice/QuizModeNew';
import { TypingMode } from './practice/TypingMode';
import { PracticeType } from './PracticeTypeSelector';
import { CelebrationScreen } from '../shared/CelebrationScreen';
import { usePracticeQueue, QueueMode } from '../../hooks/usePracticeQueue';
import { useContent } from '../../context/ContentContext';
import type { FlashcardResult, McqResult, TypingResult } from '../../types/practice';

interface PracticeSessionProps {
  mode: string;
  queueMode?: QueueMode;
  type: PracticeType;
  hskLevel?: number;
  lessonNumber?: number;
  currentLessonIndex?: number;
  onClose: () => void;
}

export function PracticeSession({ 
  mode, 
  queueMode = 'learn',
  type, 
  hskLevel = 1,
  lessonNumber,
  currentLessonIndex = 0,
  onClose,
}: PracticeSessionProps) {
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [startTime] = useState(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  // Get resolver from ContentContext
  const { resolveWords, isReady: contentReady } = useContent();

  // Smart Layer integration with queue mode
  const {
    queue,
    currentIndex,
    currentWord,
    isLoading,
    isComplete,
    progress,
    isFallback,
    emptyReason,
    recordResult,
    reset,
  } = usePracticeQueue({ 
    mode: queueMode,
    hskLevel,
    lessonNumber,
    currentLessonIndex,
    maxItems: queueMode === 'test' ? 50 : 20,
    resolveWords: contentReady ? resolveWords : undefined,
  });

  // Handle flashcard result with submit guard
  const handleFlashcardResult = useCallback(async (result: FlashcardResult) => {
    if (submitting) return;
    setSubmitting(true);
    
    try {
      if (result.correct) {
        setCorrectCount(c => c + 1);
      }
      await recordResult(result);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, recordResult]);

  // Handle MCQ result with submit guard
  const handleMcqResult = useCallback(async (result: McqResult) => {
    if (submitting) return;
    setSubmitting(true);
    
    try {
      if (result.attempts <= 3) {
        setCorrectCount(c => c + 1);
      }
      await recordResult(result);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, recordResult]);

  // Handle typing result with submit guard
  const handleTypingResult = useCallback(async (result: TypingResult) => {
    if (submitting) return;
    setSubmitting(true);
    
    try {
      if (result.correct) {
        setCorrectCount(c => c + 1);
      }
      await recordResult(result);
    } finally {
      setSubmitting(false);
    }
  }, [submitting, recordResult]);

  // Loading state
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading practice session...</Text>
      </View>
    );
  }

  // Empty state - no words available for this mode
  if (emptyReason && queue.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.emptyEmoji}>
          {queueMode === 'review' ? '🎉' : '📚'}
        </Text>
        <Text style={styles.emptyTitle}>
          {queueMode === 'review' ? 'All Caught Up!' : 'No Words Available'}
        </Text>
        <Text style={styles.emptyText}>{emptyReason}</Text>
        <TouchableOpacity style={styles.backButton} onPress={onClose}>
          <Text style={styles.backButtonText}>Back to Vocabulary</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Complete state
  if (isComplete) {
    const durationSeconds = Math.floor((Date.now() - startTime) / 1000);
    const mins = Math.floor(durationSeconds / 60);
    const secs = durationSeconds % 60;
    const durationStr = `${mins}m ${secs}s`;
    const accuracy = queue.length > 0 
      ? `${Math.round((correctCount / queue.length) * 100)}%`
      : '100%';

    return (
      <CelebrationScreen 
        duration={durationStr}
        accuracy={accuracy}
        wordsLearned={queue.length}
        xpEarned={correctCount * 10 + 20}
        onContinue={onClose}
        onRetry={() => {
          setCorrectCount(0);
          reset();
        }}
      />
    );
  }

  // Guard against undefined currentWord
  if (!currentWord) {
    return (
      <View style={styles.loadingContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.loadingText}>No words to practice</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Background Gradient */}
      <LinearGradient
        colors={['#F8FAFC', '#EFF6FF']}
        style={StyleSheet.absoluteFill}
      />

      <PracticeHeader 
        progress={progress} 
        onClose={() => setShowExitConfirm(true)}
        onSettings={() => {}}
      />

      {/* Fallback indicator (dev only) */}
      {isFallback && __DEV__ && (
        <View style={styles.fallbackBanner}>
          <Text style={styles.fallbackText}>⚠️ Using fallback data</Text>
        </View>
      )}

      <View style={styles.content}>
        {type === 'flashcards' && (
          <FlashcardMode 
            key={`flashcard-${currentWord.id}`}
            word={currentWord} 
            onResult={handleFlashcardResult}
            disabled={submitting}
          />
        )}
        {type === 'quiz' && (
          <QuizMode 
            key={`quiz-${currentWord.id}`}
            word={currentWord} 
            onResult={handleMcqResult}
            disabled={submitting}
          />
        )}
        {type === 'typing' && (
          <TypingMode 
            key={`typing-${currentWord.id}`}
            word={currentWord} 
            onResult={handleTypingResult}
            disabled={submitting}
          />
        )}
      </View>

      <ExitConfirmation 
        isVisible={showExitConfirm} 
        onCancel={() => setShowExitConfirm(false)}
        onConfirm={onClose}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textSecondary,
  },
  fallbackBanner: {
    backgroundColor: '#FEF3C7',
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  fallbackText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.xl,
  },
  backButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.lg,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
