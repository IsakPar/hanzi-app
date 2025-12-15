import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { colors, typography, spacing, borderRadius } from '../../theme';
import { Bot, AlertCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withRepeat, 
  withTiming, 
  Easing, 
  withSequence,
  cancelAnimation
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { generateTutorLesson, type TutorLesson, type GenerateLessonParams } from '../../services/ai-tutor';

const { width } = Dimensions.get('window');

// Loading phases for UI feedback
const LOADING_PHASES = [
  'Analyzing vocabulary...',
  'Crafting reading passage...',
  'Generating exercises...',
  'Validating content...',
];

interface GenerationOverlayProps {
  isVisible: boolean;
  params: GenerateLessonParams | null;
  onCancel: () => void;
  onComplete: (lesson: TutorLesson) => void;
  onError: (error: string) => void;
}

export function GenerationOverlay({ 
  isVisible, 
  params,
  onCancel, 
  onComplete,
  onError,
}: GenerationOverlayProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  const abortControllerRef = useRef<AbortController | null>(null);

  // Animations
  const rotation = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    let progressInterval: NodeJS.Timeout;
    let phaseInterval: NodeJS.Timeout;
    
    if (isVisible && params) {
      // Reset state
      setPhaseIndex(0);
      setProgress(0);
      setError(null);
      rotation.value = 0;
      pulse.value = 1;

      // Start animations
      rotation.value = withRepeat(
        withTiming(360, { duration: 2000, easing: Easing.linear }), 
        -1
      );
      pulse.value = withRepeat(
        withSequence(
        withTiming(1.2, { duration: 1000 }),
        withTiming(1, { duration: 1000 })
        ), 
        -1
      );

      // Progress animation (visual only, doesn't reflect actual API progress)
      const startTime = Date.now();
      const estimatedDuration = 15000; // 15 seconds estimate
      
      progressInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        // Ease out - fast start, slow end (never reaches 100% until complete)
        const rawProgress = Math.min(elapsed / estimatedDuration, 0.95);
        const easedProgress = 1 - Math.pow(1 - rawProgress, 3);
        setProgress(easedProgress);
      }, 100);

      // Phase cycling
      phaseInterval = setInterval(() => {
        setPhaseIndex(prev => (prev + 1) % LOADING_PHASES.length);
      }, 3000);

      // Call API
      abortControllerRef.current = new AbortController();
      
      generateTutorLesson(params)
        .then(lesson => {
          clearInterval(progressInterval);
          clearInterval(phaseInterval);
          setProgress(1);
          
          // Small delay to show completion
          setTimeout(() => {
            onComplete(lesson);
          }, 500);
        })
        .catch(err => {
          clearInterval(progressInterval);
          clearInterval(phaseInterval);

          if (err.name === 'AbortError') {
            // User cancelled
            return;
        }
          
          const message = err.message || 'Failed to generate lesson';
          setError(message);
          onError(message);
        });

    } else {
        cancelAnimation(rotation);
        cancelAnimation(pulse);
    }

    return () => {
      clearInterval(progressInterval);
      clearInterval(phaseInterval);
      abortControllerRef.current?.abort();
    };
  }, [isVisible, params]);

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    onCancel();
  };

  const animatedRotateStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${rotation.value}deg` }]
  }));

  const animatedPulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: 0.8
  }));

  if (!isVisible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <LinearGradient
          colors={['rgba(255,255,255,0.95)', 'rgba(255,255,255,0.98)']}
          style={StyleSheet.absoluteFill}
      />
      
      {error ? (
        // Error state
        <View style={styles.errorContainer}>
          <View style={styles.errorIcon}>
            <AlertCircle size={48} color={colors.error} />
          </View>
          <Text style={styles.errorTitle}>Generation Failed</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={handleCancel}>
            <Text style={styles.retryText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        // Loading state
        <>
      <View style={styles.loaderContainer}>
          {/* Animated Ring */}
          <Animated.View style={[styles.ringContainer, animatedRotateStyle]}>
            <Svg height="120" width="120" viewBox="0 0 120 120">
              <Circle 
                cx="60" cy="60" r="50" 
                stroke="#E5E7EB" 
                strokeWidth="4"
                fill="none"
              />
              <Circle 
                cx="60" cy="60" r="50" 
                stroke={colors.primary} 
                strokeWidth="4"
                strokeDasharray="80 200"
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>
          
          {/* Pulsing Core */}
          <Animated.View style={[styles.core, animatedPulseStyle]}>
            <Bot size={40} color={colors.primary} />
          </Animated.View>
      </View>

      {/* Dynamic Text */}
      <View style={styles.textContainer}>
        <Text style={styles.loadingTitle}>Building Lesson</Text>
            <Text style={styles.loadingSub}>{LOADING_PHASES[phaseIndex]}</Text>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
      </View>

          <TouchableOpacity onPress={handleCancel} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Cancel</Text>
      </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  },
  loaderContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  ringContainer: {
    position: 'absolute',
  },
  core: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  loadingTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  loadingSub: {
    fontSize: 16,
    color: colors.textSecondary,
    minHeight: 24,
  },
  progressTrack: {
    width: width * 0.7,
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: spacing.xl,
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 3,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
  },
  cancelText: {
    color: colors.textTertiary,
    fontSize: 14,
    fontWeight: '600',
  },
  // Error styles
  errorContainer: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  errorIcon: {
    marginBottom: spacing.lg,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  errorMessage: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    marginBottom: spacing.xl,
    lineHeight: 22,
  },
  retryBtn: {
    backgroundColor: colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});
