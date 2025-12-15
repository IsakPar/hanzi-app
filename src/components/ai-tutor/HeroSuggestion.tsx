import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../../theme';
import { Sparkles, RefreshCw, PlayCircle, AlertCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useMetrics } from '../../context/MetricsContext';
import { useContent } from '../../context/ContentContext';
import type { PracticeWord } from '../../types/practice';

export interface WeakWordSuggestion {
  words: PracticeWord[];
  wordIds: string[];
  lessonPosition: number;
}

interface HeroSuggestionProps {
  onGenerate: (suggestion: WeakWordSuggestion) => void;
  onRefresh?: () => void;
}

export function HeroSuggestion({ onGenerate, onRefresh }: HeroSuggestionProps) {
  const { isReady, isEnabled, getWeakWords, getDistribution, currentLessonIndex } = useMetrics();
  const { resolveWords } = useContent();
  
  const [suggestion, setSuggestion] = useState<WeakWordSuggestion | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasData, setHasData] = useState(false);

  // Load weak words on mount and when metrics change
  useEffect(() => {
    async function loadSuggestion() {
      if (!isReady || !isEnabled) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        
        // Get weakest words from Smart Layer (IDs)
        const weakIds = getWeakWords(5, 60); // Up to 5 words with strength < 60
        
        if (weakIds.length === 0) {
          // Fallback: get from distribution
          const dist = getDistribution();
          const fallbackIds = [...dist.critical, ...dist.weak].slice(0, 5);
          
          if (fallbackIds.length === 0) {
            setHasData(false);
            setIsLoading(false);
            return;
          }
          
          const words = await resolveWords(fallbackIds);
          setSuggestion({ words, wordIds: fallbackIds, lessonPosition: currentLessonIndex });
          setHasData(true);
        } else {
          // Resolve IDs to full word data
          const words = await resolveWords(weakIds);
          setSuggestion({ words, wordIds: weakIds, lessonPosition: currentLessonIndex });
          setHasData(true);
        }
      } catch (error) {
        console.error('[HeroSuggestion] Error loading weak words:', error);
        setHasData(false);
      } finally {
        setIsLoading(false);
      }
    }

    loadSuggestion();
  }, [isReady, isEnabled, getWeakWords, getDistribution, resolveWords]);

  const handleRefresh = async () => {
    // Shuffle and get different weak words
    if (!isEnabled) return;
    
    setIsLoading(true);
    try {
      const allWeak = getWeakWords(20, 70); // Get more, then pick randomly
      const shuffled = [...allWeak].sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, 5);
      
      if (selected.length > 0) {
        const words = await resolveWords(selected);
        setSuggestion({ words, wordIds: selected, lessonPosition: currentLessonIndex });
      }
    } catch (error) {
      console.error('[HeroSuggestion] Refresh error:', error);
    } finally {
      setIsLoading(false);
      onRefresh?.();
    }
  };

  const handleGenerate = () => {
    if (suggestion) {
      onGenerate(suggestion);
    }
  };

  // Get display text for weak words
  const getWordsDisplay = (): string => {
    if (!suggestion || suggestion.words.length === 0) {
      return 'vocabulary';
    }
    const chars = suggestion.words.slice(0, 3).map(w => w.simplified || w.character);
    return chars.join(', ');
  };

  const getDescription = (): string => {
    if (!suggestion || suggestion.words.length === 0) {
      return 'Start practicing to get personalized recommendations!';
    }
    const count = suggestion.words.length;
    return `We found ${count} word${count > 1 ? 's' : ''} that need review. A quick focused lesson will help solidify them.`;
  };

  // No data state - encourage practice first
  if (!isLoading && !hasData) {
    return (
      <View style={styles.heroCard}>
        <LinearGradient
          colors={['#F3F4F6', '#E5E7EB']} // Gray 100 -> 200
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroGradient}
        >
          <View style={styles.heroHeader}>
            <View style={[styles.iconCircle, { backgroundColor: colors.textSecondary }]}>
              <AlertCircle size={20} color="white" />
            </View>
            <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>Getting Started</Text>
          </View>

          <Text style={[styles.heroTitle, { color: colors.textSecondary }]}>No Data Yet</Text>
          <Text style={[styles.heroDesc, { color: colors.textTertiary }]}>
            Complete some lessons or vocabulary practice first. The AI Tutor will then create personalized lessons based on your weak areas.
          </Text>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.heroCard}>
      <LinearGradient
        colors={['#FFF7ED', '#FFEDD5']} // Amber 50 -> 100
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroGradient}
      >
        <View style={styles.heroHeader}>
          <View style={[styles.iconCircle, { backgroundColor: '#F59E0B' }]}>
            <Sparkles size={20} color="white" />
          </View>
          <Text style={styles.heroLabel}>Recommended Focus</Text>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#B45309" />
            <Text style={styles.loadingText}>Analyzing your progress...</Text>
          </View>
        ) : (
          <>
            <Text style={styles.heroTitle}>Review: {getWordsDisplay()}</Text>
            <Text style={styles.heroDesc}>{getDescription()}</Text>

        <View style={styles.actionRow}>
              <TouchableOpacity style={styles.refreshBtn} onPress={handleRefresh}>
            <RefreshCw size={16} color="#B45309" />
                <Text style={styles.refreshText}>Different Words</Text>
          </TouchableOpacity>
          
              <TouchableOpacity 
                style={styles.primaryBtn} 
                activeOpacity={0.8} 
                onPress={handleGenerate}
                disabled={!suggestion || suggestion.words.length === 0}
              >
            <LinearGradient
                  colors={['#CA8A04', '#92400E']}
              style={styles.btnGradient}
            >
              <Text style={styles.primaryBtnText}>Generate Lesson</Text>
              <PlayCircle size={18} color="white" />
            </LinearGradient>
          </TouchableOpacity>
        </View>
          </>
        )}

        {/* Decorative Circles */}
        <View style={[styles.circle, styles.circle1]} />
        <View style={[styles.circle, styles.circle2]} />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    borderRadius: borderRadius.xl,
    ...shadows.md,
    marginBottom: spacing.xl,
  },
  heroGradient: {
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    position: 'relative',
    minHeight: 200,
    justifyContent: 'space-between',
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: spacing.sm,
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#78350F',
    marginBottom: 8,
  },
  heroDesc: {
    fontSize: 15,
    color: '#92400E',
    lineHeight: 22,
    fontWeight: '500',
    marginBottom: spacing.lg,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: spacing.xl,
  },
  loadingText: {
    fontSize: 15,
    color: '#92400E',
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
  },
  refreshText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#B45309',
  },
  primaryBtn: {
    borderRadius: borderRadius.full,
    ...shadows.sm,
  },
  btnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: borderRadius.full,
  },
  primaryBtnText: {
    color: 'white',
    fontWeight: '700',
    fontSize: 14,
  },
  circle: {
    position: 'absolute',
    borderRadius: 999,
  },
  circle1: {
    top: -40,
    right: -40,
    width: 120,
    height: 120,
    borderWidth: 2,
    borderColor: '#FDE68A',
    opacity: 0.5,
  },
  circle2: {
    bottom: -20,
    left: -20,
    width: 80,
    height: 80,
    backgroundColor: '#FEF3C7',
    opacity: 0.6,
  },
});
