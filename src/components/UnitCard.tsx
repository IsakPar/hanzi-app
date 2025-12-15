import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, LayoutAnimation, Platform, UIManager } from 'react-native';
import { colors, borderRadius, spacing, shadows, typography } from '../theme';
import { CheckCircle, Circle, Lock, ChevronDown, ChevronUp, Clock, Play } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

interface UnitLesson {
  id: string;
  title: string;
  status: 'completed' | 'active' | 'locked';
  duration?: string;
}

interface UnitCardProps {
  unitNumber: number;
  title: string;
  description: string;
  lessons: UnitLesson[];
  isLocked?: boolean;
  defaultExpanded?: boolean;
  gradientColors?: [string, string];
  accentColor?: string;
  onPressLesson: (lessonId: string) => void;
}

export const UnitCard: React.FC<UnitCardProps> = ({ 
  unitNumber, 
  title, 
  description, 
  lessons,
  isLocked = false,
  defaultExpanded = false,
  gradientColors = ['#EEF2FF', '#C7D2FE'], // Default Indigo pastel
  accentColor = '#4F46E5', // Default Indigo
  onPressLesson
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const toggleExpand = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded(!expanded);
  };

  // Calculate progress
  const completedCount = lessons.filter(l => l.status === 'completed').length;
  const progress = Math.round((completedCount / lessons.length) * 100);

  return (
    <View style={[styles.container, isLocked && styles.lockedContainer]}>
      {/* Header - Clickable to Toggle */}
      <TouchableOpacity 
        activeOpacity={0.9} 
        onPress={!isLocked ? toggleExpand : undefined}
      >
        <LinearGradient
          colors={isLocked ? ['#F3F4F6', '#E5E7EB'] : gradientColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          <View style={styles.headerTop}>
            <View style={[styles.unitBadge, { backgroundColor: 'rgba(255,255,255,0.6)' }]}>
              <Text style={[styles.unitText, { color: isLocked ? colors.textSecondary : accentColor }]}>UNIT {unitNumber}</Text>
            </View>
            {isLocked ? (
              <Lock size={20} color={colors.textTertiary} />
            ) : (
              <View style={[styles.progressBadge, { backgroundColor: 'rgba(255,255,255,0.6)' }]}>
                <Text style={[styles.progressText, { color: accentColor }]}>{progress}%</Text>
              </View>
            )}
          </View>
          
          <View style={styles.titleRow}>
            <View style={{flex: 1}}>
              <Text style={[styles.title, { color: isLocked ? colors.textSecondary : '#1E1B4B' }]}>{title}</Text>
              <Text style={[styles.description, { color: isLocked ? colors.textTertiary : '#312E81' }]} numberOfLines={expanded ? undefined : 1}>
                {description}
              </Text>
            </View>
            {!isLocked && (
              <View style={styles.chevron}>
                {expanded ? <ChevronUp size={24} color={accentColor} /> : <ChevronDown size={24} color={accentColor} />}
              </View>
            )}
          </View>

          {/* Decorative Circles (Visual Consistency) */}
          {!isLocked && (
            <>
              <View style={[styles.circle, styles.circle1, { borderColor: accentColor }]} />
              <View style={[styles.circle, styles.circle2, { backgroundColor: accentColor }]} />
            </>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {/* Lessons List (Collapsible) */}
      {expanded && !isLocked && (
        <View style={styles.lessonList}>
          {lessons.map((lesson, index) => {
            const isActive = lesson.status === 'active';
            return (
              <TouchableOpacity 
                key={lesson.id} 
                style={[
                  styles.lessonRow, 
                  index !== lessons.length - 1 && styles.lessonBorder,
                  isActive && { backgroundColor: '#F8FAFC' } // Subtle highlight for active
                ]}
                disabled={lesson.status === 'locked'}
                activeOpacity={0.7}
                onPress={() => onPressLesson(lesson.id)}
              >
                <View style={styles.statusIcon}>
                  {lesson.status === 'completed' ? (
                    <CheckCircle size={24} color={colors.success} fill="#DCFCE7" />
                  ) : lesson.status === 'locked' ? (
                    <Lock size={18} color={colors.textTertiary} />
                  ) : (
                    <Circle size={24} color={accentColor} strokeWidth={2.5} />
                  )}
                </View>
                
                <View style={styles.lessonInfo}>
                  <Text style={[
                    styles.lessonTitle, 
                    lesson.status === 'locked' && styles.lockedText,
                    isActive && { color: accentColor, fontWeight: '700' }
                  ]}>
                    {lesson.title}
                  </Text>
                  {lesson.duration && (
                    <View style={styles.metaRow}>
                      <Clock size={12} color={isActive ? accentColor : colors.textTertiary} />
                      <Text style={[styles.duration, isActive && { color: accentColor }]}>{lesson.duration}</Text>
                    </View>
                  )}
                </View>
                
                {isActive && (
                   <TouchableOpacity style={styles.startBadge}>
                     <LinearGradient
                        colors={[accentColor, accentColor]} // Could add gradient here too
                        style={{ padding: 8, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                     >
                       <Text style={styles.startText}>Start</Text>
                       <Play size={12} color="white" fill="white" />
                     </LinearGradient>
                   </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    marginBottom: spacing.lg,
    ...shadows.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  lockedContainer: {
    borderColor: 'transparent',
  },
  headerGradient: {
    padding: spacing.md,
    paddingBottom: spacing.lg,
    position: 'relative',
    overflow: 'hidden',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    zIndex: 10,
  },
  unitBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: borderRadius.sm,
  },
  unitText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  progressBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: borderRadius.full,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '800',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  chevron: {
    paddingLeft: spacing.md,
  },
  
  // Decorative Circles
  circle: {
    position: 'absolute',
    borderRadius: 999,
  },
  circle1: {
    bottom: -30,
    right: -20,
    width: 100,
    height: 100,
    borderWidth: 2,
    opacity: 0.1,
  },
  circle2: {
    top: -20,
    right: 40,
    width: 60,
    height: 60,
    opacity: 0.1,
  },

  // Lesson List
  lessonList: {
    backgroundColor: colors.surface,
  },
  lessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: spacing.lg,
  },
  lessonBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  statusIcon: {
    width: 32,
    alignItems: 'center',
    marginRight: spacing.md,
  },
  lessonInfo: {
    flex: 1,
  },
  lessonTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  lockedText: {
    color: colors.textTertiary,
  },
  activeText: {
    // Handled via style prop
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  duration: {
    fontSize: 13,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  startBadge: {
    // Container for gradient
  },
  startText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'white',
  },
});
