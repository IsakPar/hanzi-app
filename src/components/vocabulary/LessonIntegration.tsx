import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronUp, ChevronRight, BookOpen, Check, Eye } from 'lucide-react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../../theme';
import { useContent } from '../../context/ContentContext';
import type { CachedLesson, LessonPracticeData } from '../../services/content/types';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

/** How many lessons ahead the user can preview */
const LOOKAHEAD = 3;

/** How many lessons to show at once */
const LESSONS_PER_PAGE = 4;

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

type LessonStatus = 'completed' | 'current' | 'preview' | 'locked';

interface EnrichedLesson extends CachedLesson {
  status: LessonStatus;
  totalWords: number;
}

interface LessonIntegrationProps {
  hskLevel?: number;
  currentLessonIndex?: number;
  onLessonPress?: (lesson: CachedLesson) => void;
  onNavigateToLessons?: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function getLessonStatus(lessonNumber: number, currentIndex: number): LessonStatus {
  if (lessonNumber < currentIndex) return 'completed';
  if (lessonNumber === currentIndex) return 'current';
  if (lessonNumber <= currentIndex + LOOKAHEAD) return 'preview';
  return 'locked';
}

function calculateTotalWords(lesson: CachedLesson): number {
  const core = lesson.targetVocabulary.length;
  const alternatives = lesson.practiceData?.slots.reduce(
    (n, s) => n + s.alternatives.length, 0
  ) ?? 0;
  const connected = lesson.practiceData?.connectedWords.length ?? 0;
  return core + alternatives + connected;
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════

function StatusIcon({ status }: { status: LessonStatus }) {
  switch (status) {
    case 'completed':
      return <Check size={14} color={colors.success} strokeWidth={3} />;
    case 'current':
      return <BookOpen size={14} color={colors.primary} strokeWidth={2} />;
    case 'preview':
      return <Eye size={14} color={colors.textTertiary} strokeWidth={2} />;
    default:
      return null;
  }
}

function LessonRow({ 
  lesson, 
  onPress,
  isLast,
}: { 
  lesson: EnrichedLesson;
  onPress: () => void;
  isLast: boolean;
}) {
  const isCurrent = lesson.status === 'current';
  const isPreview = lesson.status === 'preview';
  
  return (
    <TouchableOpacity 
      style={[
        styles.lessonRow,
        isCurrent && styles.lessonRowCurrent,
        !isLast && styles.lessonRowBorder,
      ]} 
      activeOpacity={0.7}
      onPress={onPress}
    >
      {/* Lesson Number Badge */}
      <View style={[
        styles.lessonIcon, 
        isCurrent && styles.lessonIconCurrent,
        isPreview && styles.lessonIconPreview,
      ]}>
        <Text style={[
          styles.lessonNumber,
          isCurrent && styles.lessonNumberCurrent,
        ]}>
          {lesson.lessonNumber}
        </Text>
      </View>

      {/* Lesson Info */}
      <View style={styles.lessonInfo}>
        <View style={styles.lessonTitleRow}>
          <Text style={[
            styles.lessonTitle,
            isPreview && styles.lessonTitlePreview,
          ]} numberOfLines={1}>
            {lesson.title}
          </Text>
          {isCurrent && (
            <View style={styles.currentBadge}>
              <Text style={styles.currentBadgeText}>Current</Text>
            </View>
          )}
        </View>
        <View style={styles.lessonMeta}>
          <StatusIcon status={lesson.status} />
          <Text style={[
            styles.lessonSub,
            isPreview && styles.lessonSubPreview,
          ]}>
            {lesson.totalWords} words
          </Text>
        </View>
      </View>

      {/* Action */}
      <View style={[
        styles.lessonAction,
        isCurrent && styles.lessonActionCurrent,
      ]}>
        <Text style={[
          styles.actionText,
          isCurrent && styles.actionTextCurrent,
        ]}>
          {isPreview ? 'Preview' : 'Practice'}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

function UnlockCTA({ 
  currentLesson, 
  onNavigate,
}: { 
  currentLesson: number;
  onNavigate?: () => void;
}) {
  return (
    <View style={styles.unlockCta}>
      <Text style={styles.unlockEmoji}>🎯</Text>
      <Text style={styles.unlockTitle}>Want more vocabulary?</Text>
      <Text style={styles.unlockSubtitle}>
        Complete Lesson {currentLesson} to unlock new words!
      </Text>
      {onNavigate && (
        <TouchableOpacity style={styles.unlockButton} onPress={onNavigate}>
          <Text style={styles.unlockButtonText}>Go to Lessons</Text>
          <ChevronRight size={16} color="#fff" />
        </TouchableOpacity>
      )}
    </View>
  );
}

function PaginationButton({
  direction,
  onPress,
  count,
}: {
  direction: 'earlier' | 'later';
  onPress: () => void;
  count: number;
}) {
  return (
    <TouchableOpacity style={styles.paginationButton} onPress={onPress}>
      {direction === 'earlier' && <ChevronUp size={14} color={colors.textSecondary} />}
      <Text style={styles.paginationText}>
        {direction === 'earlier' ? `${count} earlier lessons` : `${count} more lessons`}
      </Text>
      {direction === 'later' && <ChevronUp size={14} color={colors.textSecondary} style={{ transform: [{ rotate: '180deg' }] }} />}
    </TouchableOpacity>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function LessonIntegration({ 
  hskLevel = 1, 
  currentLessonIndex = 1,
  onLessonPress,
  onNavigateToLessons,
}: LessonIntegrationProps) {
  const { isReady, getLessons, isLevelAvailable } = useContent();
  const [lessons, setLessons] = useState<CachedLesson[]>([]);
  const [pageOffset, setPageOffset] = useState(0);

  // Load lessons from cache
  useEffect(() => {
    if (!isReady) return;
    
    const loadLessons = async () => {
      if (isLevelAvailable(hskLevel)) {
        const cached = await getLessons(hskLevel);
        setLessons(cached);
      }
    };
    
    loadLessons();
  }, [isReady, hskLevel, isLevelAvailable, getLessons]);

  // Filter and enrich accessible lessons
  const accessibleLessons = useMemo((): EnrichedLesson[] => {
    const maxAccessible = currentLessonIndex + LOOKAHEAD;
    
    return lessons
      .filter(l => l.lessonNumber <= maxAccessible)
      .map(l => ({
        ...l,
        status: getLessonStatus(l.lessonNumber, currentLessonIndex),
        totalWords: calculateTotalWords(l),
      }))
      .sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [lessons, currentLessonIndex]);

  // Pagination logic - show most recent lessons by default
  const { visibleLessons, canSeeEarlier, earlierCount } = useMemo(() => {
    const total = accessibleLessons.length;
    
    // Start from the end (most recent) and paginate backwards
    const endIndex = total - pageOffset;
    const startIndex = Math.max(0, endIndex - LESSONS_PER_PAGE);
    
    return {
      visibleLessons: accessibleLessons.slice(startIndex, endIndex),
      canSeeEarlier: startIndex > 0,
      earlierCount: startIndex,
    };
  }, [accessibleLessons, pageOffset]);

  const handleSeeEarlier = useCallback(() => {
    setPageOffset(p => p + LESSONS_PER_PAGE);
  }, []);

  const handleSeeLater = useCallback(() => {
    setPageOffset(p => Math.max(0, p - LESSONS_PER_PAGE));
  }, []);

  const handleLessonPress = useCallback((lesson: CachedLesson) => {
    onLessonPress?.(lesson);
  }, [onLessonPress]);

  // Empty state - no content downloaded
  if (!isReady || lessons.length === 0) {
    return (
      <View>
        <Text style={styles.sectionTitle}>Practice by Lesson</Text>
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📚</Text>
          <Text style={styles.emptyText}>
            Download HSK {hskLevel} content to practice by lesson
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View>
      <Text style={styles.sectionTitle}>Practice by Lesson</Text>
      
      <View style={styles.container}>
        {/* Earlier lessons button */}
        {canSeeEarlier && (
          <PaginationButton 
            direction="earlier" 
            onPress={handleSeeEarlier}
            count={earlierCount}
          />
        )}

        {/* Lesson list */}
        <View style={styles.lessonList}>
          {visibleLessons.map((lesson, index) => (
            <LessonRow
              key={lesson.id}
              lesson={lesson}
              onPress={() => handleLessonPress(lesson)}
              isLast={index === visibleLessons.length - 1}
            />
          ))}
        </View>

        {/* Later lessons button (if paginated back) */}
        {pageOffset > 0 && (
          <PaginationButton 
            direction="later" 
            onPress={handleSeeLater}
            count={Math.min(pageOffset, LESSONS_PER_PAGE)}
          />
        )}

        {/* Unlock CTA */}
        <UnlockCTA 
          currentLesson={currentLessonIndex}
          onNavigate={onNavigateToLessons}
        />
      </View>
    </View>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════════

const styles = StyleSheet.create({
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  container: {
    gap: spacing.sm,
  },
  lessonList: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
    overflow: 'hidden',
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  lessonRowCurrent: {
    backgroundColor: colors.primaryLight + '15',
  },
  lessonRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  lessonIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    backgroundColor: colors.surfaceHighlight,
  },
  lessonIconCurrent: {
    backgroundColor: colors.primary,
  },
  lessonIconPreview: {
    backgroundColor: colors.surfaceHighlight,
    opacity: 0.7,
  },
  lessonNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  lessonNumberCurrent: {
    color: '#FFFFFF',
  },
  lessonInfo: {
    flex: 1,
  },
  lessonTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  lessonTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    flexShrink: 1,
  },
  lessonTitlePreview: {
    color: colors.textSecondary,
  },
  currentBadge: {
    backgroundColor: colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  currentBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  lessonMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  lessonSub: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  lessonSubPreview: {
    color: colors.textTertiary,
  },
  lessonAction: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.full,
  },
  lessonActionCurrent: {
    backgroundColor: colors.primary,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  actionTextCurrent: {
    color: '#FFFFFF',
  },
  paginationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
  },
  paginationText: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  unlockCta: {
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  unlockEmoji: {
    fontSize: 28,
    marginBottom: spacing.xs,
  },
  unlockTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  unlockSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  unlockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  unlockButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  emptyState: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyEmoji: {
    fontSize: 32,
    marginBottom: spacing.sm,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
