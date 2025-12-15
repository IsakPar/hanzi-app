import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, SafeAreaView } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../theme';
import { ArrowLeft, Mic, Volume2, CheckCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SpeechContent, SpeechResult, SpeechWord } from '../types/speech';
import { SpeechPracticeSession } from '../components/speech';
import { CelebrationScreen } from '../components/shared/CelebrationScreen';

// Mock data for testing - in production this would come from your API/lesson content
const MOCK_SPEECH_CONTENT: SpeechContent[] = [
  {
    id: '1',
    text: '你好',
    pinyin: 'nǐ hǎo',
    meaning: 'Hello',
    segments: [
      { word: '你', pinyin: 'nǐ', writtenTone: 3, actualTone: 2, startMs: 0, endMs: 400 },
      { word: '好', pinyin: 'hǎo', writtenTone: 3, actualTone: 3, startMs: 400, endMs: 800 },
    ],
    audioUri: 'https://example.com/audio/nihao.mp3', // Replace with actual audio
    audioDuration: 800,
  },
  {
    id: '2',
    text: '谢谢',
    pinyin: 'xiè xie',
    meaning: 'Thank you',
    segments: [
      { word: '谢', pinyin: 'xiè', writtenTone: 4, actualTone: 4, startMs: 0, endMs: 400 },
      { word: '谢', pinyin: 'xie', writtenTone: 4, actualTone: 0, startMs: 400, endMs: 700 },
    ],
    audioUri: 'https://example.com/audio/xiexie.mp3',
    audioDuration: 700,
  },
  {
    id: '3',
    text: '再见',
    pinyin: 'zài jiàn',
    meaning: 'Goodbye',
    segments: [
      { word: '再', pinyin: 'zài', writtenTone: 4, actualTone: 4, startMs: 0, endMs: 400 },
      { word: '见', pinyin: 'jiàn', writtenTone: 4, actualTone: 4, startMs: 400, endMs: 800 },
    ],
    audioUri: 'https://example.com/audio/zaijian.mp3',
    audioDuration: 800,
  },
];

type ScreenPhase = 'selection' | 'practice' | 'celebration';

interface SpeechPracticeScreenProps {
  navigation?: any;
}

export function SpeechPracticeScreen({ navigation }: SpeechPracticeScreenProps) {
  const [phase, setPhase] = useState<ScreenPhase>('selection');
  const [selectedContent, setSelectedContent] = useState<SpeechContent[]>([]);
  const [results, setResults] = useState<SpeechResult[]>([]);
  
  // Selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  const handleToggleSelection = useCallback((id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);
  
  const handleStartPractice = useCallback(() => {
    const content = MOCK_SPEECH_CONTENT.filter(c => selectedIds.has(c.id));
    if (content.length === 0) {
      // If nothing selected, practice all
      setSelectedContent(MOCK_SPEECH_CONTENT);
    } else {
      setSelectedContent(content);
    }
    setPhase('practice');
  }, [selectedIds]);
  
  const handleComplete = useCallback((practiceResults: SpeechResult[]) => {
    setResults(practiceResults);
    setPhase('celebration');
  }, []);
  
  const handleExit = useCallback(() => {
    setPhase('selection');
    setSelectedIds(new Set());
    setResults([]);
  }, []);
  
  const handleFinish = useCallback(() => {
    navigation?.goBack?.() || handleExit();
  }, [navigation, handleExit]);
  
  // Calculate stats for celebration
  const totalScore = results.length > 0
    ? Math.round(results.reduce((sum, r) => sum + r.overallScore, 0) / results.length)
    : 0;
  
  // Selection Screen
  if (phase === 'selection') {
    return (
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation?.goBack?.()}
            style={styles.backBtn}
          >
            <ArrowLeft size={24} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Speech Practice</Text>
            <Text style={styles.headerSubtitle}>Practice your pronunciation</Text>
          </View>
        </View>
        
        {/* Beta Badge */}
        <View style={styles.betaBadgeContainer}>
          <LinearGradient
            colors={['#EDE9FE', '#DDD6FE']}
            style={styles.betaBadge}
          >
            <Text style={styles.betaBadgeText}>🧪 BETA FEATURE</Text>
          </LinearGradient>
        </View>
        
        {/* Content List */}
        <ScrollView style={styles.contentList} contentContainerStyle={styles.contentListContent}>
          <Text style={styles.sectionTitle}>Select words to practice</Text>
          
          {MOCK_SPEECH_CONTENT.map((content) => {
            const isSelected = selectedIds.has(content.id);
            return (
              <TouchableOpacity
                key={content.id}
                style={[styles.contentCard, isSelected && styles.contentCardSelected]}
                onPress={() => handleToggleSelection(content.id)}
                activeOpacity={0.7}
              >
                <View style={styles.contentInfo}>
                  <Text style={styles.contentHanzi}>{content.text}</Text>
                  <Text style={styles.contentPinyin}>{content.pinyin}</Text>
                  <Text style={styles.contentMeaning}>{content.meaning}</Text>
                </View>
                
                <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                  {isSelected && <CheckCircle size={24} color="white" />}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        
        {/* Start Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.startBtn}
            onPress={handleStartPractice}
            activeOpacity={0.8}
          >
            <Mic size={20} color="white" />
            <Text style={styles.startBtnText}>
              {selectedIds.size > 0 
                ? `Practice ${selectedIds.size} word${selectedIds.size > 1 ? 's' : ''}`
                : 'Practice All'
              }
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }
  
  // Practice Session
  if (phase === 'practice') {
    return (
      <SpeechPracticeSession
        contents={selectedContent}
        onComplete={handleComplete}
        onExit={handleExit}
      />
    );
  }
  
  // Celebration Screen
  if (phase === 'celebration') {
    // Calculate duration (mock for now)
    const totalTime = results.reduce((sum, r) => sum + r.timeMs, 0);
    const minutes = Math.floor(totalTime / 60000);
    const seconds = Math.floor((totalTime % 60000) / 1000);
    const durationStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    return (
      <CelebrationScreen
        duration={durationStr}
        accuracy={`${totalScore}%`}
        wordsLearned={results.length}
        xpEarned={Math.round(totalScore * 0.5)}
        onContinue={handleFinish}
        onRetry={() => {
          setPhase('selection');
          setResults([]);
        }}
      />
    );
  }
  
  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  backBtn: {
    padding: spacing.sm,
    marginRight: spacing.md,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  betaBadgeContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  betaBadge: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
  },
  betaBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7C3AED',
    textAlign: 'center',
  },
  contentList: {
    flex: 1,
  },
  contentListContent: {
    padding: spacing.lg,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
  },
  contentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 2,
    borderColor: 'transparent',
    ...shadows.sm,
  },
  contentCardSelected: {
    borderColor: colors.primary,
    backgroundColor: `${colors.primary}08`,
  },
  contentInfo: {
    flex: 1,
  },
  contentHanzi: {
    fontSize: 28,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  contentPinyin: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.primary,
    marginBottom: 2,
  },
  contentMeaning: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  checkbox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  footer: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: borderRadius.full,
    ...shadows.md,
  },
  startBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: 'white',
  },
});

