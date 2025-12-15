/**
 * WritingPracticeScreen
 * 
 * Main screen for handwriting practice.
 * Beautiful landing with options, character selection, and practice sessions.
 */

import React, { useState, useCallback } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ScrollView,
  TextInput,
  FlatList,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeInDown, FadeInUp, SlideInRight } from 'react-native-reanimated';
import { 
  Search, 
  PenTool, 
  Shuffle, 
  Star, 
  ChevronLeft, 
  Check,
  Target,
  TrendingUp,
  Zap,
  BookOpen,
  ArrowRight,
  X,
} from 'lucide-react-native';
import { WritingSession } from '../components/handwriting';
import { 
  isCharacterSupported, 
  getStrokeCount,
  getAllCharacterStats,
  getWeakCharacters,
  getInsights,
} from '../services/handwriting';
import type { WritingResult, PracticeMode } from '../types/handwriting';
import { colors, borderRadius, shadows, spacing, typography } from '../theme';

// ============================================
// Constants
// ============================================

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Sample vocabulary data (replace with actual vocab)
const SAMPLE_WORDS = [
  { hanzi: '一', pinyin: 'yī', meaning: 'one' },
  { hanzi: '二', pinyin: 'èr', meaning: 'two' },
  { hanzi: '三', pinyin: 'sān', meaning: 'three' },
  { hanzi: '大', pinyin: 'dà', meaning: 'big' },
  { hanzi: '小', pinyin: 'xiǎo', meaning: 'small' },
  { hanzi: '人', pinyin: 'rén', meaning: 'person' },
  { hanzi: '口', pinyin: 'kǒu', meaning: 'mouth' },
  { hanzi: '日', pinyin: 'rì', meaning: 'sun/day' },
  { hanzi: '月', pinyin: 'yuè', meaning: 'moon/month' },
  { hanzi: '水', pinyin: 'shuǐ', meaning: 'water' },
  { hanzi: '火', pinyin: 'huǒ', meaning: 'fire' },
  { hanzi: '我', pinyin: 'wǒ', meaning: 'I/me' },
  { hanzi: '你', pinyin: 'nǐ', meaning: 'you' },
  { hanzi: '他', pinyin: 'tā', meaning: 'he' },
  { hanzi: '好', pinyin: 'hǎo', meaning: 'good' },
  { hanzi: '中', pinyin: 'zhōng', meaning: 'middle' },
  { hanzi: '国', pinyin: 'guó', meaning: 'country' },
  { hanzi: '学', pinyin: 'xué', meaning: 'study' },
  { hanzi: '爱', pinyin: 'ài', meaning: 'love' },
  { hanzi: '是', pinyin: 'shì', meaning: 'is/am' },
];

// ============================================
// Types
// ============================================

type ScreenView = 'landing' | 'selection' | 'practice' | 'results';

interface WordItem {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

// ============================================
// Landing Screen Component
// ============================================

interface LandingScreenProps {
  onStartQuick: () => void;
  onStartCustom: () => void;
  onBack: () => void;
}

function LandingScreen({ onStartQuick, onStartCustom, onBack }: LandingScreenProps) {
  const insights = getInsights();
  
  return (
    <ScrollView 
      style={styles.landingScroll}
      contentContainerStyle={styles.landingContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <Animated.View entering={FadeIn.delay(100)} style={styles.landingHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <ChevronLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.betaHeaderBadge}>
          <Text style={styles.betaHeaderText}>BETA</Text>
        </View>
      </Animated.View>

      {/* Hero Section */}
      <Animated.View entering={FadeInUp.delay(200)}>
        <LinearGradient
          colors={['#0EA5E9', '#0284C7']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroIconContainer}>
            <PenTool size={40} color="#FFFFFF" />
          </View>
          <Text style={styles.heroTitle}>Writing Practice</Text>
          <Text style={styles.heroSubtitle}>
            Master stroke order and build muscle memory
          </Text>
          
          {/* Decorative elements */}
          <View style={styles.heroCircle1} />
          <View style={styles.heroCircle2} />
        </LinearGradient>
      </Animated.View>

      {/* Stats Row */}
      {insights.totalPracticed > 0 && (
        <Animated.View entering={FadeInUp.delay(300)} style={styles.statsRow}>
          <View style={styles.statCard}>
            <TrendingUp size={20} color={colors.primary} />
            <Text style={styles.statValue}>{insights.totalPracticed}</Text>
            <Text style={styles.statLabel}>Practiced</Text>
          </View>
          <View style={styles.statCard}>
            <Target size={20} color={colors.success} />
            <Text style={styles.statValue}>{insights.averageScore}%</Text>
            <Text style={styles.statLabel}>Avg Score</Text>
          </View>
          <View style={styles.statCard}>
            <BookOpen size={20} color={colors.accent} />
            <Text style={styles.statValue}>{insights.uniqueCharacters}</Text>
            <Text style={styles.statLabel}>Characters</Text>
          </View>
        </Animated.View>
      )}

      {/* Quick Start Options */}
      <Animated.View entering={FadeInUp.delay(400)} style={styles.optionsSection}>
        <Text style={styles.sectionTitle}>Quick Start</Text>
        
        <TouchableOpacity 
          style={styles.optionCard}
          onPress={onStartQuick}
          activeOpacity={0.9}
        >
          <LinearGradient
            colors={['#F0F9FF', '#E0F2FE']}
            style={styles.optionGradient}
          >
            <View style={styles.optionIconBox}>
              <Zap size={24} color="#0EA5E9" />
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={styles.optionTitle}>Quick Practice</Text>
              <Text style={styles.optionDesc}>5 random characters to warm up</Text>
            </View>
            <ArrowRight size={20} color="#0EA5E9" />
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.optionCard}
          onPress={onStartCustom}
          activeOpacity={0.9}
        >
          <LinearGradient
            colors={['#FDF4FF', '#FAE8FF']}
            style={styles.optionGradient}
          >
            <View style={[styles.optionIconBox, { backgroundColor: '#F5D0FE' }]}>
              <Target size={24} color="#A855F7" />
            </View>
            <View style={styles.optionTextContainer}>
              <Text style={[styles.optionTitle, { color: '#6B21A8' }]}>Custom Practice</Text>
              <Text style={styles.optionDesc}>Choose specific characters</Text>
            </View>
            <ArrowRight size={20} color="#A855F7" />
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* How It Works */}
      <Animated.View entering={FadeInUp.delay(500)} style={styles.howSection}>
        <Text style={styles.sectionTitle}>How It Works</Text>
        
        <View style={styles.stepRow}>
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>1</Text>
          </View>
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Watch & Learn</Text>
            <Text style={styles.stepDesc}>See stroke order and direction with animated guides</Text>
          </View>
        </View>

        <View style={styles.stepRow}>
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>2</Text>
          </View>
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Trace & Practice</Text>
            <Text style={styles.stepDesc}>Draw over the character to build muscle memory</Text>
          </View>
        </View>

        <View style={styles.stepRow}>
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>3</Text>
          </View>
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Get Feedback</Text>
            <Text style={styles.stepDesc}>See your score for order, direction, and accuracy</Text>
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
}

// ============================================
// Character Card Component
// ============================================

interface CharacterCardProps {
  word: WordItem;
  selected: boolean;
  onToggle: () => void;
  stats?: { averageScore: number; practiceCount: number } | null;
}

function CharacterCard({ word, selected, onToggle, stats }: CharacterCardProps) {
  const strokeCount = getStrokeCount(word.hanzi);
  const isSupported = isCharacterSupported(word.hanzi);
  
  return (
    <TouchableOpacity
      style={[
        styles.charCard,
        selected && styles.charCardSelected,
        !isSupported && styles.charCardDisabled,
      ]}
      onPress={onToggle}
      disabled={!isSupported}
      activeOpacity={0.8}
    >
      {selected && (
        <View style={styles.checkBadge}>
          <Check size={10} color={colors.textInverted} />
        </View>
      )}
      
      <Text style={[styles.charCardHanzi, !isSupported && styles.charCardHanziDisabled]}>
        {word.hanzi}
      </Text>
      <Text style={styles.charCardPinyin}>{word.pinyin}</Text>
      
      {isSupported ? (
        <Text style={styles.charCardStrokes}>{strokeCount} strokes</Text>
      ) : (
        <Text style={styles.charCardUnsupported}>N/A</Text>
      )}
      
      {stats && stats.practiceCount > 0 && (
        <View style={styles.statsIndicator}>
          <View style={[
            styles.scoreBar, 
            { 
              width: `${stats.averageScore}%`,
              backgroundColor: stats.averageScore >= 70 ? colors.success : colors.warning 
            }
          ]} />
        </View>
      )}
    </TouchableOpacity>
  );
}

// ============================================
// Selection Screen Component
// ============================================

interface SelectionScreenProps {
  words: WordItem[];
  selectedChars: Set<string>;
  onToggleChar: (char: string) => void;
  onStartPractice: (mode: PracticeMode) => void;
  onBack: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

function SelectionScreen({
  words,
  selectedChars,
  onToggleChar,
  onStartPractice,
  onBack,
  searchQuery,
  onSearchChange,
}: SelectionScreenProps) {
  const stats = getAllCharacterStats();
  const statsMap = new Map(stats.map(s => [s.character, s]));
  
  const filteredWords = words.filter(word => {
    if (!searchQuery) return true;
    return (
      word.hanzi.includes(searchQuery) ||
      word.pinyin.toLowerCase().includes(searchQuery.toLowerCase()) ||
      word.meaning.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });
  
  const handleSelectRandom = () => {
    const supported = filteredWords.filter(w => isCharacterSupported(w.hanzi));
    const shuffled = [...supported].sort(() => Math.random() - 0.5);
    shuffled.slice(0, 5).forEach(w => {
      if (!selectedChars.has(w.hanzi)) onToggleChar(w.hanzi);
    });
  };
  
  const handleClearSelection = () => {
    selectedChars.forEach(char => onToggleChar(char));
  };

  return (
    <View style={styles.selectionContainer}>
      {/* Header */}
      <Animated.View entering={FadeIn} style={styles.selectionHeader}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <ChevronLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.selectionTitle}>Select Characters</Text>
        <TouchableOpacity 
          onPress={handleClearSelection}
          style={styles.clearBtn}
          disabled={selectedChars.size === 0}
        >
          <Text style={[
            styles.clearBtnText,
            selectedChars.size === 0 && { opacity: 0.4 }
          ]}>Clear</Text>
        </TouchableOpacity>
      </Animated.View>
      
      {/* Search */}
      <Animated.View entering={FadeInDown.delay(100)} style={styles.searchContainer}>
        <Search size={18} color={colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by character, pinyin, or meaning..."
          placeholderTextColor={colors.textTertiary}
          value={searchQuery}
          onChangeText={onSearchChange}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => onSearchChange('')}>
            <X size={18} color={colors.textTertiary} />
          </TouchableOpacity>
        )}
      </Animated.View>
      
      {/* Quick Actions */}
      <Animated.View entering={FadeInDown.delay(150)} style={styles.quickActions}>
        <TouchableOpacity style={styles.quickBtn} onPress={handleSelectRandom}>
          <Shuffle size={14} color={colors.primary} />
          <Text style={styles.quickBtnText}>Random 5</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickBtn} onPress={() => {
          const weak = getWeakCharacters().slice(0, 5);
          weak.forEach(w => {
            if (!selectedChars.has(w.character)) onToggleChar(w.character);
          });
        }}>
          <Star size={14} color={colors.warning} />
          <Text style={styles.quickBtnText}>Weak Spots</Text>
        </TouchableOpacity>
      </Animated.View>
      
      {/* Character Grid */}
      <FlatList
        data={filteredWords}
        numColumns={5}
        keyExtractor={item => item.hanzi}
        contentContainerStyle={styles.charGrid}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeIn.delay(50 * Math.min(index, 10))}>
            <CharacterCard
              word={item}
              selected={selectedChars.has(item.hanzi)}
              onToggle={() => onToggleChar(item.hanzi)}
              stats={statsMap.get(item.hanzi)}
            />
          </Animated.View>
        )}
      />
      
      {/* Start Button */}
      <Animated.View entering={FadeInUp} style={styles.startFooter}>
        <View style={styles.selectedInfo}>
          <Text style={styles.selectedCount}>{selectedChars.size}</Text>
          <Text style={styles.selectedLabel}>selected</Text>
        </View>
        
        <View style={styles.startBtnsRow}>
          <TouchableOpacity
            style={[styles.startBtn, styles.startBtnOutline]}
            onPress={() => onStartPractice('freehand')}
            disabled={selectedChars.size === 0}
          >
            <Text style={[
              styles.startBtnOutlineText,
              selectedChars.size === 0 && { opacity: 0.4 }
            ]}>Freehand</Text>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={[
              styles.startBtn, 
              styles.startBtnFilled,
              selectedChars.size === 0 && styles.startBtnDisabled
            ]}
            onPress={() => onStartPractice('guided')}
            disabled={selectedChars.size === 0}
          >
            <PenTool size={18} color={colors.textInverted} />
            <Text style={styles.startBtnFilledText}>Start Practice</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

// ============================================
// Results Summary Component
// ============================================

interface ResultsSummaryProps {
  results: WritingResult[];
  onPracticeMore: () => void;
  onExit: () => void;
}

function ResultsSummary({ results, onPracticeMore, onExit }: ResultsSummaryProps) {
  const avgScore = results.reduce((sum, r) => sum + r.score, 0) / results.length;
  const perfectCount = results.filter(r => r.score >= 90).length;
  
  return (
    <Animated.View entering={FadeIn} style={styles.resultsContainer}>
      <LinearGradient
        colors={['#0EA5E9', '#0284C7']}
        style={styles.resultsHeader}
      >
        <Text style={styles.resultsEmoji}>🎉</Text>
        <Text style={styles.resultsTitle}>Practice Complete!</Text>
        <Text style={styles.resultsSubtitle}>
          {results.length} character{results.length > 1 ? 's' : ''} practiced
        </Text>
      </LinearGradient>
      
      <View style={styles.resultsStatsRow}>
        <View style={styles.resultsStat}>
          <Text style={styles.resultsStatValue}>{Math.round(avgScore)}</Text>
          <Text style={styles.resultsStatLabel}>Avg Score</Text>
        </View>
        <View style={styles.resultsStatDivider} />
        <View style={styles.resultsStat}>
          <Text style={styles.resultsStatValue}>{perfectCount}</Text>
          <Text style={styles.resultsStatLabel}>Excellent</Text>
        </View>
      </View>
      
      <ScrollView style={styles.resultsScroll} showsVerticalScrollIndicator={false}>
        {results.map((result, index) => (
          <Animated.View 
            key={result.character + index}
            entering={SlideInRight.delay(index * 80)}
            style={styles.resultRow}
          >
            <Text style={styles.resultChar}>{result.character}</Text>
            <View style={styles.resultBarBg}>
              <View 
                style={[
                  styles.resultBarFill, 
                  { width: `${result.score}%` },
                  result.score >= 90 ? styles.barExcellent :
                  result.score >= 70 ? styles.barGood :
                  styles.barNeedsWork
                ]} 
              />
            </View>
            <Text style={styles.resultScoreText}>{result.score}</Text>
          </Animated.View>
        ))}
      </ScrollView>
      
      <View style={styles.resultsFooter}>
        <TouchableOpacity style={styles.resultsBtn} onPress={onPracticeMore}>
          <Text style={styles.resultsBtnText}>Practice More</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.resultsBtn, styles.resultsBtnPrimary]} 
          onPress={onExit}
        >
          <Text style={styles.resultsBtnPrimaryText}>Done</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

// ============================================
// Main Screen Component
// ============================================

export function WritingPracticeScreen({ navigation }: { navigation: any }) {
  const [view, setView] = useState<ScreenView>('landing');
  const [selectedChars, setSelectedChars] = useState<Set<string>>(new Set());
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('guided');
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<WritingResult[]>([]);
  
  const handleToggleChar = useCallback((char: string) => {
    setSelectedChars(prev => {
      const next = new Set(prev);
      if (next.has(char)) {
        next.delete(char);
      } else {
        next.add(char);
      }
      return next;
    });
  }, []);
  
  const handleQuickStart = useCallback(() => {
    const supported = SAMPLE_WORDS.filter(w => isCharacterSupported(w.hanzi));
    const shuffled = [...supported].sort(() => Math.random() - 0.5);
    const chars = shuffled.slice(0, 5).map(w => w.hanzi);
    setSelectedChars(new Set(chars));
    setPracticeMode('guided');
    setView('practice');
  }, []);
  
  const handleStartPractice = useCallback((mode: PracticeMode) => {
    if (selectedChars.size === 0) return;
    setPracticeMode(mode);
    setView('practice');
  }, [selectedChars]);
  
  const handlePracticeComplete = useCallback((practiceResults: WritingResult[]) => {
    setResults(practiceResults);
    setView('results');
  }, []);
  
  const handleBack = useCallback(() => {
    navigation.goBack();
  }, [navigation]);
  
  const handlePracticeMore = useCallback(() => {
    setView('landing');
    setSelectedChars(new Set());
    setResults([]);
  }, []);

  // Render based on view
  if (view === 'practice') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <WritingSession
          characters={Array.from(selectedChars)}
          initialMode={practiceMode}
          onComplete={handlePracticeComplete}
          onExit={() => setView('landing')}
        />
      </SafeAreaView>
    );
  }
  
  if (view === 'results') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <ResultsSummary
          results={results}
          onPracticeMore={handlePracticeMore}
          onExit={handleBack}
        />
      </SafeAreaView>
    );
  }
  
  if (view === 'selection') {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <SelectionScreen
          words={SAMPLE_WORDS}
          selectedChars={selectedChars}
          onToggleChar={handleToggleChar}
          onStartPractice={handleStartPractice}
          onBack={() => setView('landing')}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      </SafeAreaView>
    );
  }
  
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <LandingScreen
        onStartQuick={handleQuickStart}
        onStartCustom={() => setView('selection')}
        onBack={handleBack}
      />
    </SafeAreaView>
  );
}

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  
  // Landing Screen
  landingScroll: {
    flex: 1,
  },
  landingContent: {
    padding: spacing.lg,
    paddingBottom: 100,
  },
  landingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  betaHeaderBadge: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  betaHeaderText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  heroCard: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    marginBottom: spacing.lg,
    overflow: 'hidden',
    ...shadows.lg,
  },
  heroIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: spacing.xs,
  },
  heroSubtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
  },
  heroCircle1: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.1)',
    bottom: -50,
    right: -30,
  },
  heroCircle2: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.05)',
    top: -20,
    left: -20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  statLabel: {
    fontSize: 11,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  optionsSection: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  optionCard: {
    borderRadius: borderRadius.xl,
    marginBottom: spacing.md,
    ...shadows.sm,
    backgroundColor: colors.surface,
  },
  optionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
  },
  optionIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0C4A6E',
    marginBottom: 2,
  },
  optionDesc: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  howSection: {
    marginBottom: spacing.xl,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  stepNumberText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textInverted,
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  stepDesc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  
  // Selection Screen
  selectionContainer: {
    flex: 1,
  },
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  selectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  clearBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.error,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    height: 48,
  },
  searchInput: {
    flex: 1,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    fontSize: 15,
    color: colors.textPrimary,
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  charGrid: {
    paddingHorizontal: spacing.md,
    paddingBottom: 180,
  },
  charCard: {
    flex: 1,
    margin: 4,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    minHeight: 72,
    maxWidth: (SCREEN_WIDTH - spacing.md * 2 - 32) / 5,
  },
  charCardSelected: {
    borderColor: colors.primary,
    backgroundColor: '#EEF2FF',
  },
  charCardDisabled: {
    opacity: 0.4,
  },
  checkBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  charCardHanzi: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  charCardHanziDisabled: {
    color: colors.textTertiary,
  },
  charCardPinyin: {
    fontSize: 9,
    color: colors.textSecondary,
    marginTop: 1,
  },
  charCardStrokes: {
    fontSize: 8,
    color: colors.textTertiary,
    marginTop: 1,
  },
  charCardUnsupported: {
    fontSize: 8,
    color: colors.error,
    marginTop: 1,
  },
  statsIndicator: {
    width: '100%',
    height: 3,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 2,
    marginTop: 4,
    overflow: 'hidden',
  },
  scoreBar: {
    height: '100%',
    borderRadius: 2,
  },
  startFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadows.lg,
  },
  selectedInfo: {
    alignItems: 'center',
    marginRight: spacing.lg,
  },
  selectedCount: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.primary,
  },
  selectedLabel: {
    fontSize: 11,
    color: colors.textTertiary,
  },
  startBtnsRow: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  startBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: 14,
    borderRadius: borderRadius.lg,
  },
  startBtnOutline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  startBtnFilled: {
    backgroundColor: colors.primary,
    ...shadows.md,
  },
  startBtnDisabled: {
    backgroundColor: colors.surfaceHighlight,
    opacity: 0.6,
  },
  startBtnOutlineText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  startBtnFilledText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textInverted,
  },
  
  // Results
  resultsContainer: {
    flex: 1,
  },
  resultsHeader: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  resultsEmoji: {
    fontSize: 48,
    marginBottom: spacing.sm,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textInverted,
  },
  resultsSubtitle: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    marginTop: spacing.xs,
  },
  resultsStatsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  resultsStat: {
    alignItems: 'center',
    paddingHorizontal: spacing.xxl,
  },
  resultsStatDivider: {
    width: 1,
    backgroundColor: colors.border,
  },
  resultsStatValue: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  resultsStatLabel: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  resultsScroll: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  resultChar: {
    width: 36,
    fontSize: 22,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  resultBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: colors.surfaceHighlight,
    borderRadius: 4,
    marginHorizontal: spacing.md,
    overflow: 'hidden',
  },
  resultBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  barExcellent: {
    backgroundColor: colors.success,
  },
  barGood: {
    backgroundColor: colors.primary,
  },
  barNeedsWork: {
    backgroundColor: colors.warning,
  },
  resultScoreText: {
    width: 36,
    textAlign: 'right',
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  resultsFooter: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  resultsBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    backgroundColor: colors.surfaceHighlight,
  },
  resultsBtnPrimary: {
    backgroundColor: colors.primary,
  },
  resultsBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  resultsBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textInverted,
  },
});

export default WritingPracticeScreen;
