/**
 * Tutor Lesson Screen
 * 
 * Renders AI-generated tutor lessons with proper tracking.
 */

import React, { useMemo } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { LessonRenderer } from '../components/lesson/LessonRenderer';
import { mapTutorLessonToLessonData } from '../services/ai-tutor/lesson-mapper';
import { colors, spacing } from '../theme';
import { AlertCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { TutorLesson } from '../services/ai-tutor';

type TutorLessonRouteParams = {
  TutorLesson: {
    lesson: TutorLesson;
    focusWordsDisplay: string[];
  };
};

export default function TutorLessonScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<TutorLessonRouteParams, 'TutorLesson'>>();
  const { lesson, focusWordsDisplay } = route.params || {};

  // Map TutorLesson to LessonData
  const lessonData = useMemo(() => {
    if (!lesson) return null;
    return mapTutorLessonToLessonData(lesson, focusWordsDisplay || []);
  }, [lesson, focusWordsDisplay]);

  // No lesson data
  if (!lessonData) {
    return (
      <View style={styles.centerContainer}>
        <LinearGradient
          colors={['#F8FAFC', '#EFF6FF']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.errorCard}>
          <AlertCircle size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>No Lesson Data</Text>
          <Text style={styles.errorText}>
            The AI lesson data was not found. Please try generating again.
          </Text>
          <TouchableOpacity 
            style={styles.backButton} 
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Render the lesson
  return (
    <View style={styles.container}>
      <LessonRenderer 
        lesson={lessonData} 
        onExit={() => navigation.goBack()}
        trackingMode="tutor"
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

