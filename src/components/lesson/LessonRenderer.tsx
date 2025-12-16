import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LessonData, LessonBlock } from '../../types/lesson';
import { colors, spacing, shadows } from '../../theme';
import { X, Settings } from 'lucide-react-native';
import { PlayAudioButton } from './PlayAudioButton';
import { HeroBlock } from './blocks/HeroBlock';
import { VocabularyBlock } from './blocks/VocabularyBlock';
import { GrammarBlock } from './blocks/GrammarBlock';
import { PatternBlock } from './blocks/PatternBlock';
import { ListeningBlock } from './blocks/ListeningBlock';
import { SpeakingBlock } from './blocks/SpeakingBlock';
import { SpeechPracticeV2Block } from './blocks/SpeechPracticeV2Block';
import { ReadingBlock } from './blocks/ReadingBlock';
import { MatchBlock } from './blocks/MatchBlock';
import { FillInBlankBlock } from './blocks/FillInBlankBlock';
import { TranslationBlock } from './blocks/TranslationBlock';
import { SummaryBlock } from './blocks/SummaryBlock';
import { ScrambleBlock } from './blocks/ScrambleBlock';
import { IntruderBlock } from './blocks/IntruderBlock';
import { QuizBlock } from './blocks/QuizBlock';
// New independent blocks
import { DialogueBlock } from './blocks/DialogueBlock';
import { DragSentenceBlock } from './blocks/DragSentenceBlock';
import { BuildSentenceBlock } from './blocks/BuildSentenceBlock';
import { ExplainBlock } from './blocks/ExplainBlock';
import { TipBlock } from './blocks/TipBlock';
import { ExitConfirmation } from '../vocabulary/practice/ExitConfirmation';
import { LessonBackground } from './LessonBackground';
import { LessonSettingsSheet } from './LessonSettingsSheet';
import { useLessonTracking, type BlockResult, type TrackingMode } from '../../hooks/useLessonTracking';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

interface LessonRendererProps {
  lesson: LessonData;
  onExit: () => void;
  /** Tracking mode: 'lesson' for curriculum lessons, 'tutor' for AI generated */
  trackingMode?: TrackingMode;
}

export function LessonRenderer({ lesson, onExit, trackingMode = 'lesson' }: LessonRendererProps) {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  
  // Smart Layer tracking
  const { 
    trackBlockCompletion, 
    resetBlockTimer, 
    getBlockDuration 
  } = useLessonTracking(lesson.id, trackingMode);
  
  // Track block start time
  const blockStartTime = useRef<number>(Date.now());
  
  const currentBlock = lesson.blocks[currentIndex];
  const progress = (currentIndex / lesson.blocks.length) * 100;

  // Reset timer when block changes
  useEffect(() => {
    blockStartTime.current = Date.now();
    resetBlockTimer();
  }, [currentIndex, resetBlockTimer]);

  /**
   * Handle block completion with optional result data.
   * Blocks that test the user should call this with a result.
   * 
   * No more "Good Job" overlay - each block handles its own micro-feedback.
   */
  const handleNext = (result?: BlockResult) => {
    // Track the block completion in Smart Layer
    if (result) {
      trackBlockCompletion(currentBlock, result);
    } else {
      // For blocks without explicit results, track as viewed
      const durationMs = Date.now() - blockStartTime.current;
      // Only track if it's a testable block type that was auto-completed
      if (!['hero', 'vocabulary', 'grammar', 'pattern', 'listening', 'reading', 'summary'].includes(currentBlock.type)) {
        trackBlockCompletion(currentBlock, {
          correct: true,  // Assume correct if no explicit result
          durationMs,
        });
      }
    }

    // Advance immediately - each block handles its own feedback
    advanceBlock();
  };

  const advanceBlock = () => {
    if (currentIndex < lesson.blocks.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onExit(); 
    }
  };

  const handleBack = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  const renderBlock = (block: LessonBlock) => {
    // Only show back button if not on first block
    const canGoBack = currentIndex > 0;
    
    switch (block.type) {
      case 'hero':
        return <HeroBlock data={block} onNext={handleNext} />;
      case 'vocabulary':
        return <VocabularyBlock data={block} onNext={handleNext} />;
      case 'grammar':
        return <GrammarBlock data={block} onNext={handleNext} onBack={canGoBack ? handleBack : undefined} />;
      case 'pattern':
        return <PatternBlock data={block} onNext={handleNext} onBack={canGoBack ? handleBack : undefined} />;
      case 'listening':
        return <ListeningBlock data={block} onNext={handleNext} />;
      case 'speaking':
        return <SpeakingBlock data={block} onNext={handleNext} />;
      case 'speech_practice_v2':
        return <SpeechPracticeV2Block data={block} onNext={handleNext} lessonId={lesson.id} />;
      case 'reading':
        return <ReadingBlock data={block} onNext={handleNext} />;
      case 'match':
        return <MatchBlock data={block} onNext={handleNext} />;
      case 'fill_blank':
        return <FillInBlankBlock data={block} onNext={handleNext} />;
      case 'translation':
        return <TranslationBlock data={block} onNext={handleNext} />;
      case 'scramble':
        return <ScrambleBlock data={block} onNext={handleNext} />;
      case 'intruder':
        return <IntruderBlock data={block} onNext={handleNext} />;
      case 'quiz':
        return <QuizBlock data={block} onNext={handleNext} />;
      case 'summary':
        return <SummaryBlock data={block} onNext={onExit} />;
      // New independent blocks
      case 'dialogue':
        return <DialogueBlock data={block} onNext={handleNext} />;
      case 'drag_sentence':
        return <DragSentenceBlock data={block} onNext={handleNext} />;
      case 'build_sentence':
        return <BuildSentenceBlock data={block} onNext={handleNext} />;
      case 'explain':
        return <ExplainBlock data={block} onNext={handleNext} onBack={canGoBack ? handleBack : undefined} />;
      case 'tip':
        return <TipBlock data={block} onNext={handleNext} onBack={canGoBack ? handleBack : undefined} />;
      default:
        // TypeScript exhaustive check - this handles any future block types
        return <Text style={{color: 'white'}}>Unknown Block: {(block as any).type}</Text>;
    }
  };

  return (
    <LessonBackground>
      <View style={styles.container}>
        {/* Progress Bar */}
        <View style={[styles.progressContainer, { marginTop: insets.top }]}>
          <View style={[styles.progressBar, { width: `${progress}%` }]} />
        </View>

        {/* Exit Button (Top Left) */}
        <TouchableOpacity 
          style={[styles.exitButton, { top: insets.top + 20 }]} 
          onPress={() => setShowExitConfirm(true)}
        >
          <X size={24} color={colors.textPrimary} />
        </TouchableOpacity>

        {/* Audio Button (Top Center-Right, if block has audio) */}
        {(() => {
          // Extract audio URL from current block (different block types have different properties)
          const block = currentBlock as any;
          const audioUrl = block.audioUrl || block.questionAudioUrl;
          if (!audioUrl) return null;
          return (
            <View style={[styles.audioButton, { top: insets.top + 20 }]}>
              <PlayAudioButton audioUrl={audioUrl} size="sm" />
            </View>
          );
        })()}

        {/* Settings Button (Top Right) */}
        <TouchableOpacity 
          style={[styles.settingsButton, { top: insets.top + 20 }]} 
          onPress={() => setShowSettings(true)}
        >
          <Settings size={22} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Block Content */}
        <View style={styles.content}>
          {renderBlock(currentBlock)}
        </View>

        {/* Exit Confirmation */}
        <ExitConfirmation
          isVisible={showExitConfirm}
          onConfirm={onExit}
          onCancel={() => setShowExitConfirm(false)}
        />

        {/* Settings Sheet */}
        <LessonSettingsSheet
          visible={showSettings}
          onClose={() => setShowSettings(false)}
        />
      </View>
    </LessonBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Background handled by LessonBackground
  },
  progressContainer: {
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.04)', 
    width: '100%',
    marginTop: 0, 
    zIndex: 10,
  },
  progressBar: {
    height: '100%',
    backgroundColor: colors.success, // Jade green progress
  },
  exitButton: {
    position: 'absolute',
    top: 20, 
    left: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    ...shadows.sm,
  },
  audioButton: {
    position: 'absolute',
    top: 20,
    right: 70, // Offset from settings button
    zIndex: 10,
  },
  settingsButton: {
    position: 'absolute',
    top: 20, 
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    ...shadows.sm,
  },
  content: {
    flex: 1,
  },
});
