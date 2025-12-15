import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenWrapper } from '../components/ScreenWrapper';
import { HSKLevelSelector } from '../components/HSKLevelSelector';
import { colors, typography, spacing } from '../theme';
import { ModeGrid } from '../components/vocabulary/ModeGrid';
import { LessonIntegration } from '../components/vocabulary/LessonIntegration';
import { PracticeTypeSelector, PracticeType } from '../components/vocabulary/PracticeTypeSelector';
import { useMetrics } from '../context/MetricsContext';
import type { QueueMode } from '../hooks/usePracticeQueue';

// Map UI mode IDs to queue modes
const QUEUE_MODE_MAP: Record<string, QueueMode> = {
  learn: 'learn',
  review: 'review',
  test: 'test',
};

export default function VocabularyScreen() {
  const navigation = useNavigation();
  const { currentLessonIndex, currentLevel: metricsLevel } = useMetrics();
  const [currentLevel, setCurrentLevel] = useState(1);
  const [activeMode, setActiveMode] = useState('learn');
  const [selectedModeForSession, setSelectedModeForSession] = useState<string | null>(null);

  const handleModeSelect = (modeId: string) => {
    setActiveMode(modeId);
    
    // Writing mode navigates directly to WritingPractice screen
    if (modeId === 'writing') {
      // @ts-ignore - navigation types not fully set up in playground
      navigation.navigate('WritingPractice', { hskLevel: currentLevel });
      return;
    }
    
    setSelectedModeForSession(modeId);
  };

  const handleTypeSelect = (type: PracticeType) => {
    if (selectedModeForSession) {
      const queueMode = QUEUE_MODE_MAP[selectedModeForSession] || 'learn';
      
      // Navigate to the dedicated Practice Screen
      // @ts-ignore - params are valid but not typed in this playground context easily
      navigation.navigate('Practice', { 
        mode: selectedModeForSession,
        queueMode,
        type,
        hskLevel: currentLevel,
        currentLessonIndex,
      });
      setSelectedModeForSession(null);
    }
  };

  const handleLessonPress = (lesson: { lessonNumber: number }) => {
    // For lesson-specific practice, show practice type selector
    // then navigate with queueMode: 'lesson'
    // For now, navigate directly
    // @ts-ignore
    navigation.navigate('Practice', {
      mode: 'lesson',
      queueMode: 'lesson',
      type: 'flashcards',
      hskLevel: currentLevel,
      lessonNumber: lesson.lessonNumber,
    });
  };

  return (
    <ScreenWrapper>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={[typography.h1, { color: colors.textPrimary }]}>Vocabulary</Text>
            <Text style={typography.subtitle}>Expand your lexicon</Text>
          </View>
          <HSKLevelSelector 
            currentLevel={currentLevel} 
            onChangeLevel={setCurrentLevel}
          />
        </View>

        <ModeGrid activeMode={activeMode} onSelectMode={handleModeSelect} />
        
        <LessonIntegration 
          hskLevel={currentLevel}
          onLessonPress={handleLessonPress}
        />

      </ScrollView>

      {/* Practice Type Selector Overlay */}
      {selectedModeForSession && (
        <PracticeTypeSelector 
          onSelect={handleTypeSelect} 
          onCancel={() => setSelectedModeForSession(null)} 
        />
      )}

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
    marginBottom: spacing.xl,
  },
});
