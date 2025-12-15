import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenWrapper } from '../components/ScreenWrapper';
import { HSKLevelSelector } from '../components/HSKLevelSelector'; 
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { Bot, CheckCircle2 } from 'lucide-react-native';
import { HeroSuggestion, WeakWordSuggestion } from '../components/ai-tutor/HeroSuggestion';
import { HistoryGrid } from '../components/ai-tutor/HistoryGrid';
import { GenerationOverlay } from '../components/ai-tutor/GenerationOverlay';
import { useMetrics } from '../context/MetricsContext';
import type { TutorLesson, GenerateLessonParams } from '../services/ai-tutor';

export default function AITutorScreen() {
  const navigation = useNavigation<any>();
  const { isReady: metricsReady } = useMetrics();
  
  const [filterLevel, setFilterLevel] = useState(1);
  const [showCompleted, setShowCompleted] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationParams, setGenerationParams] = useState<GenerateLessonParams | null>(null);
  const [currentSuggestion, setCurrentSuggestion] = useState<WeakWordSuggestion | null>(null);

  // Handle generate button press
  const handleGenerate = useCallback((suggestion: WeakWordSuggestion) => {
    if (!suggestion.words.length) {
      Alert.alert('No Words Selected', 'Please wait for recommendations to load.');
      return;
    }

    // Store suggestion for later use
    setCurrentSuggestion(suggestion);
    
    // Prepare generation params (userLessonPosition comes from Smart Layer via HeroSuggestion)
    const params: GenerateLessonParams = {
      focusWords: suggestion.words.map(w => w.simplified || w.character),
      userLessonPosition: suggestion.lessonPosition ?? 1,
      hskLevel: filterLevel,
    };
    
    setGenerationParams(params);
    setIsGenerating(true);
  }, [filterLevel]);

  // Handle generation complete
  const handleGenerationComplete = useCallback((lesson: TutorLesson) => {
    setIsGenerating(false);
    setGenerationParams(null);
    
    // Get display words for the lesson title
    const focusWordsDisplay = currentSuggestion?.words.map(
      w => w.simplified || w.character
    ) || [];
    
    // Navigate to the tutor lesson screen
    navigation.navigate('TutorLesson', {
      lesson,
      focusWordsDisplay,
    });
  }, [navigation, currentSuggestion]);

  // Handle generation error
  const handleGenerationError = useCallback((error: string) => {
    console.error('[AITutor] Generation error:', error);
    // Error is shown in overlay, no additional handling needed
  }, []);

  // Handle generation cancel
  const handleGenerationCancel = useCallback(() => {
    setIsGenerating(false);
    setGenerationParams(null);
  }, []);

  return (
    <ScreenWrapper>
      <View style={{ flex: 1 }}>
        <ScrollView 
          contentContainerStyle={styles.scrollContent} 
          showsVerticalScrollIndicator={false} 
          scrollEnabled={!isGenerating}
        >
          
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[typography.h1, { color: colors.textPrimary }]}>AI Tutor</Text>
              <Text style={typography.subtitle}>Personalized curriculum</Text>
            </View>
            <View style={styles.botAvatar}>
              <Bot size={24} color="white" />
            </View>
          </View>

          {/* Hero Suggestion - Connected to Smart Layer */}
          <HeroSuggestion onGenerate={handleGenerate} />

          {/* Filter Section */}
          <View style={styles.filterSection}>
            <HSKLevelSelector 
              currentLevel={filterLevel} 
              onChangeLevel={setFilterLevel}
            />
            <TouchableOpacity 
              style={[styles.toggleBtn, showCompleted && styles.toggleBtnActive]}
              onPress={() => setShowCompleted(!showCompleted)}
            >
              <CheckCircle2 size={16} color={showCompleted ? 'white' : colors.textSecondary} />
              <Text style={[styles.toggleText, showCompleted && { color: 'white' }]}>Completed</Text>
            </TouchableOpacity>
          </View>

          {/* History Grid - Past generated lessons */}
          <HistoryGrid />

          <View style={{height: 40}} />
        </ScrollView>

        {/* Generation Overlay */}
        <GenerationOverlay 
          isVisible={isGenerating} 
          params={generationParams}
          onCancel={handleGenerationCancel}
          onComplete={handleGenerationComplete}
          onError={handleGenerationError}
        />
      </View>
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
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  botAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  filterSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  toggleBtnActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
