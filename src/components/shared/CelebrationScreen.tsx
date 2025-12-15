import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Dimensions } from 'react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../../theme';
import { ArrowRight, RotateCcw, CheckCircle2, Clock, Zap, Calendar } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withDelay, 
  withTiming,
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');

export interface CelebrationStats {
  label: string;
  value: string | number;
  icon?: any;
  color?: string;
}

interface CelebrationScreenProps {
  duration: string;
  accuracy: string;
  wordsLearned: number;
  xpEarned: number;
  onContinue: () => void;
  onRetry?: () => void;
}

export function CelebrationScreen({ 
  duration,
  accuracy,
  wordsLearned,
  xpEarned,
  onContinue,
  onRetry 
}: CelebrationScreenProps) {
  
  const cardScale = useSharedValue(0.95);
  const cardOpacity = useSharedValue(0);
  const contentTranslate = useSharedValue(20);
  const contentOpacity = useSharedValue(0);

  useEffect(() => {
    cardScale.value = withDelay(100, withSpring(1));
    cardOpacity.value = withDelay(100, withTiming(1));
    contentTranslate.value = withDelay(300, withSpring(0));
    contentOpacity.value = withDelay(300, withTiming(1));
  }, []);

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
    opacity: cardOpacity.value
  }));

  const bodyStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: contentTranslate.value }],
    opacity: contentOpacity.value
  }));

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* 1. Summary Hero Card */}
        <Animated.View style={[styles.heroCardWrapper, headerStyle]}>
          <LinearGradient
            colors={['#4F46E5', '#6366F1']} // Indigo to Violet
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={styles.heroContent}>
              <View style={styles.iconCircle}>
                <CheckCircle2 size={40} color={colors.primary} fill="white" />
              </View>
              <Text style={styles.heroTitle}>Session Complete</Text>
              <Text style={styles.heroSubtitle}>Great focus today!</Text>
              
              <View style={styles.heroStatsRow}>
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatValue}>{accuracy}</Text>
                  <Text style={styles.heroStatLabel}>Accuracy</Text>
                </View>
                <View style={styles.verticalDivider} />
                <View style={styles.heroStat}>
                  <Text style={styles.heroStatValue}>+{xpEarned}</Text>
                  <Text style={styles.heroStatLabel}>XP Earned</Text>
                </View>
              </View>
            </View>
            
            {/* Subtle Texture */}
            <View style={[styles.circle, styles.circle1]} />
            <View style={[styles.circle, styles.circle2]} />
          </LinearGradient>
        </Animated.View>

        {/* 2. Session Insights */}
        <Animated.View style={[styles.detailsContainer, bodyStyle]}>
          <Text style={styles.sectionTitle}>Session Insights</Text>
          
          <View style={styles.statsGrid}>
             {/* Duration */}
             <View style={styles.statItem}>
                <View style={[styles.iconBox, { backgroundColor: '#EEF2FF' }]}>
                   <Clock size={20} color="#4F46E5" />
                </View>
                <View>
                   <Text style={styles.statVal}>{duration}</Text>
                   <Text style={styles.statLab}>Time Focused</Text>
                </View>
             </View>

             {/* Words */}
             <View style={styles.statItem}>
                <View style={[styles.iconBox, { backgroundColor: '#ECFDF5' }]}>
                   <CheckCircle2 size={20} color="#059669" />
                </View>
                <View>
                   <Text style={styles.statVal}>{wordsLearned} Words</Text>
                   <Text style={styles.statLab}>Review Count</Text>
                </View>
             </View>
          </View>

          {/* 3. Words Reviewed (Mock for now, but ready for data) */}
          <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Words Mastered</Text>
          <View style={styles.wordsList}>
             {['你好 (Hello)', '谢谢 (Thank you)', '再见 (Goodbye)'].map((word, i) => (
               <View key={i} style={styles.wordRow}>
                 <CheckCircle2 size={18} color={colors.success} style={{ marginRight: 12 }} />
                 <Text style={styles.wordText}>{word}</Text>
               </View>
             ))}
          </View>

        </Animated.View>
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        {onRetry && (
          <TouchableOpacity style={styles.retryBtn} onPress={onRetry}>
            <RotateCcw size={20} color={colors.textSecondary} />
            <Text style={styles.retryText}>Again</Text>
          </TouchableOpacity>
        )}
        
        <TouchableOpacity style={styles.continueBtn} onPress={onContinue} activeOpacity={0.8}>
          <LinearGradient
            colors={[colors.primary, colors.primaryDark]}
            style={styles.continueGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Text style={styles.continueText}>Continue</Text>
            <ArrowRight size={20} color="white" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingTop: 60,
    paddingBottom: 100,
  },
  
  // Hero Card
  heroCardWrapper: {
    marginBottom: spacing.xl,
    ...shadows.lg,
  },
  heroCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xxl,
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  heroContent: {
    alignItems: 'center',
    zIndex: 10,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    ...shadows.md,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: 'white',
    marginBottom: 4,
  },
  heroSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.9)',
    marginBottom: spacing.xl,
    fontWeight: '500',
  },
  heroStatsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    gap: spacing.xl,
    alignItems: 'center',
  },
  heroStat: {
    alignItems: 'center',
  },
  heroStatValue: {
    fontSize: 24,
    fontWeight: '800',
    color: 'white',
  },
  heroStatLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  verticalDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  circle: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'white',
    opacity: 0.05,
  },
  circle1: {
    width: 300,
    height: 300,
    top: -150,
    right: -100,
  },
  circle2: {
    width: 200,
    height: 200,
    bottom: -100,
    left: -50,
  },

  // Details
  detailsContainer: {
    paddingHorizontal: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: spacing.md,
    fontSize: 18,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statItem: {
    flex: 1,
    backgroundColor: 'white',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  statLab: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  
  // Words List
  wordsList: {
    backgroundColor: 'white',
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.sm,
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  wordText: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '600',
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.xl,
    paddingBottom: 40,
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  retryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: borderRadius.full,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  retryText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  continueBtn: {
    flex: 2,
    borderRadius: borderRadius.full,
    ...shadows.md,
  },
  continueGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: borderRadius.full,
  },
  continueText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
});
