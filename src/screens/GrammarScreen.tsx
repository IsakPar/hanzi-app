import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenWrapper } from '../components/ScreenWrapper';
import { colors, typography, spacing, borderRadius } from '../theme';
import { HSKLevelSelector } from '../components/HSKLevelSelector';
import { UnitCard } from '../components/UnitCard';
import { useContent } from '../context/ContentContext';
import type { R2Lesson, R2Unit } from '../services/content';
import { BookOpen, Download, RefreshCw, Wifi, WifiOff } from 'lucide-react-native';

// Lesson type emoji badges
const LESSON_TYPE_ICONS: Record<string, string> = {
  lesson: '📘',
  speaking: '🎤',
  mini_test: '✏️',
  hsk_test: '🎯',
};

// Color palettes for units
const UNIT_COLORS = [
  { gradient: ['#EEF2FF', '#C7D2FE'] as [string, string], accent: '#4F46E5' }, // Indigo
  { gradient: ['#FFFBEB', '#FDE68A'] as [string, string], accent: '#D97706' }, // Amber
  { gradient: ['#ECFDF5', '#A7F3D0'] as [string, string], accent: '#059669' }, // Emerald
  { gradient: ['#FFF1F2', '#FECDD3'] as [string, string], accent: '#E11D48' }, // Rose
  { gradient: ['#F0F9FF', '#BAE6FD'] as [string, string], accent: '#0284C7' }, // Sky
  { gradient: ['#FAF5FF', '#E9D5FF'] as [string, string], accent: '#9333EA' }, // Purple
];

export default function GrammarScreen() {
  const navigation = useNavigation();
  const [currentLevel, setCurrentLevel] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  
  const { 
    curriculum, 
    curriculumVersion,
    isFetchingCurriculum, 
    fetchCurriculumForLevel,
    getAllCurriculumLessons,
    getUnits,
  } = useContent();

  // Fetch curriculum on mount and when level changes
  useEffect(() => {
    if (!curriculum || curriculum.hskLevel !== currentLevel) {
      fetchCurriculumForLevel(currentLevel);
    }
  }, [currentLevel]);

  // Handle pull-to-refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchCurriculumForLevel(currentLevel);
    setRefreshing(false);
  };

  // Get all lessons from curriculum
  const allLessons = useMemo(() => getAllCurriculumLessons(), [curriculum]);
  const units = useMemo(() => getUnits(), [curriculum]);

  // Calculate progress (mock for now - would come from Smart Layer)
  const completedLessons = 0; // TODO: Get from Smart Layer
  const progress = allLessons.length > 0 
    ? Math.round((completedLessons / allLessons.length) * 100)
    : 0;

  const handleLessonPress = (lessonId: string) => {
    // @ts-ignore - Navigation typing
    navigation.navigate('Lesson', { 
      lessonId,
      hskLevel: currentLevel,
    });
  };

  // Convert R2 lessons to UnitCard format
  const mapLessonsToUnitFormat = (lessons: R2Lesson[]) => {
    return lessons.map((lesson, index) => ({
      id: lesson.id,
      title: `${LESSON_TYPE_ICONS[lesson.type] || '📖'} ${lesson.title}`,
      status: index === 0 ? 'active' as const : 'locked' as const, // First lesson is active, rest locked (mock)
      duration: `${lesson.estimatedMinutes} min`,
    }));
  };

  // Loading state
  if (isFetchingCurriculum && !curriculum) {
    return (
      <ScreenWrapper backgroundColor={colors.background}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading curriculum...</Text>
        </View>
      </ScreenWrapper>
    );
  }

  // Empty state (no curriculum available)
  if (!curriculum && !isFetchingCurriculum) {
    return (
      <ScreenWrapper backgroundColor={colors.background}>
        <View style={styles.centerContainer}>
          <WifiOff size={48} color={colors.textTertiary} />
          <Text style={styles.emptyTitle}>No Content Available</Text>
          <Text style={styles.emptyText}>
            Unable to load HSK {currentLevel} curriculum.{'\n'}
            Check your internet connection and try again.
          </Text>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => fetchCurriculumForLevel(currentLevel)}
          >
            <RefreshCw size={18} color="#FFF" />
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </ScreenWrapper>
    );
  }

  // Render curriculum
  return (
    <ScreenWrapper backgroundColor={colors.background}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[typography.h1, { color: colors.textPrimary }]}>Learn</Text>
            <Text style={typography.subtitle}>
              {curriculum?.stats.lessonCount || 0} lessons • v{curriculumVersion || '—'}
            </Text>
          </View>
          <HSKLevelSelector 
            currentLevel={currentLevel} 
            onChangeLevel={setCurrentLevel}
          />
        </View>

        {/* Progress Summary */}
        <View style={styles.progressSummary}>
          <Text style={styles.progressText}>
            HSK {currentLevel} Progress: <Text style={{color: colors.primary, fontWeight: '700'}}>{progress}%</Text>
          </Text>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${progress}%` }]} />
          </View>
        </View>

        {/* Units List */}
        <View style={styles.unitsContainer}>
          {units.length > 0 ? (
            // Render actual units
            units.map((unit, index) => {
              const colorIndex = index % UNIT_COLORS.length;
              const { gradient, accent } = UNIT_COLORS[colorIndex];
              
              return (
            <UnitCard 
              key={unit.id}
              unitNumber={unit.unitNumber}
              title={unit.title}
                  description={unit.description || ''}
                  lessons={mapLessonsToUnitFormat(unit.lessons)}
                  isLocked={index > 0} // First unit unlocked
              defaultExpanded={index === 0}
                  gradientColors={gradient}
                  accentColor={accent}
                  onPressLesson={handleLessonPress}
                />
              );
            })
          ) : (
            // Ungrouped lessons fallback (if no units defined)
            allLessons.length > 0 && (
              <UnitCard 
                unitNumber={1}
                title="HSK 1 Lessons"
                description={`${allLessons.length} lessons to master`}
                lessons={mapLessonsToUnitFormat(allLessons)}
                isLocked={false}
                defaultExpanded={true}
                gradientColors={UNIT_COLORS[0].gradient}
                accentColor={UNIT_COLORS[0].accent}
              onPressLesson={handleLessonPress}
            />
            )
          )}
        </View>

        {/* Empty lessons state */}
        {allLessons.length === 0 && (
          <View style={styles.emptyLessonsCard}>
            <BookOpen size={32} color={colors.textTertiary} />
            <Text style={styles.emptyLessonsText}>
              No lessons available for HSK {currentLevel} yet.
            </Text>
          </View>
        )}
        
        <View style={{ height: 40 }} />
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.lg,
  },
  progressSummary: {
    marginBottom: spacing.xl,
  },
  progressText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 8,
    fontWeight: '500',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: colors.border,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
  },
  unitsContainer: {
    gap: spacing.lg,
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
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.lg,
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
  emptyLessonsCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  emptyLessonsText: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
