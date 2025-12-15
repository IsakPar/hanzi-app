import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { LessonData } from '../types/lesson';
import { LessonRenderer } from '../components/lesson/LessonRenderer';
import { useContent } from '../context/ContentContext';
import { colors, spacing } from '../theme';
import { AlertCircle, RefreshCw } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

type LessonRouteParams = {
  Lesson: {
    lessonId: string;
    hskLevel?: number;
  };
};

export default function LessonScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<LessonRouteParams, 'Lesson'>>();
  const { lessonId, hskLevel = 1 } = route.params || { lessonId: '', hskLevel: 1 };

  const { 
    getLessonById, 
    curriculum, 
    fetchCurriculumForLevel,
    isFetchingCurriculum,
    setCurrentLessonId,
  } = useContent();

  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load lesson on mount
  useEffect(() => {
    loadLesson();
  }, [lessonId, curriculum]);

  const loadLesson = async () => {
    setLoading(true);
    setError(null);

    try {
      // If no curriculum loaded, fetch it first
      if (!curriculum) {
        console.log('[LessonScreen] No curriculum, fetching HSK', hskLevel);
        const success = await fetchCurriculumForLevel(hskLevel);
        if (!success) {
          setError('Failed to load curriculum. Please check your connection.');
          setLoading(false);
          return;
        }
        // The useEffect will re-run once curriculum is set
        return;
      }

      // Get the lesson by ID
      console.log('[LessonScreen] Loading lesson:', lessonId);
      const lessonData = await getLessonById(lessonId);

      if (!lessonData) {
        setError(`Lesson not found: ${lessonId}`);
        setLoading(false);
        return;
      }

      console.log('[LessonScreen] Lesson loaded:', {
        id: lessonData.id,
        title: lessonData.title,
        blocks: lessonData.blocks.length,
      });

      setLesson(lessonData);
      setCurrentLessonId(lessonData.id);
      setLoading(false);
    } catch (err) {
      console.error('[LessonScreen] Failed to load lesson:', err);
      setError(err instanceof Error ? err.message : 'Failed to load lesson');
      setLoading(false);
    }
  };

  const handleRetry = () => {
    loadLesson();
  };

  // Loading state
  if (loading || isFetchingCurriculum) {
    return (
      <View style={styles.centerContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>
          {isFetchingCurriculum ? 'Loading curriculum...' : 'Preparing lesson...'}
        </Text>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View style={styles.centerContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.errorCard}>
          <AlertCircle size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>Unable to Load Lesson</Text>
          <Text style={styles.errorText}>{error}</Text>
          <View style={styles.errorButtons}>
            <TouchableOpacity 
              style={styles.retryButton} 
              onPress={handleRetry}
            >
              <RefreshCw size={18} color="#FFF" />
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.backButtonText}>Go Back</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // No lesson state
  if (!lesson) {
    return (
      <View style={styles.centerContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.errorText}>No lesson data available</Text>
        <TouchableOpacity 
          style={styles.backButton} 
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Render the lesson
  return (
    <View style={styles.container}>
       <LessonRenderer 
         lesson={lesson} 
         onExit={() => navigation.goBack()} 
       />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white', 
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: colors.textSecondary,
  },
  errorCard: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: spacing.xl,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
    maxWidth: 320,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  errorText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  errorButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    gap: spacing.xs,
  },
  retryButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  backButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backButtonText: {
    color: colors.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
});
