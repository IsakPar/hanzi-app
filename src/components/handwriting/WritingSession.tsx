/**
 * WritingSession Component
 * 
 * Full practice flow orchestration: canvas, controls, scoring.
 * Handles the complete user journey from writing to results.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInRight, SlideOutLeft } from 'react-native-reanimated';
import { Trash2, Eye, EyeOff, Check, HelpCircle } from 'lucide-react-native';
import { WritingCanvasWithRef, WritingCanvasRef } from './WritingCanvas';
import { StrokeGuide } from './StrokeGuide';
import { ScoreDisplay } from './ScoreDisplay';
import { ExitConfirmation } from '../vocabulary/practice/ExitConfirmation';
import { PracticeHeader } from '../vocabulary/practice/PracticeHeader';
import { 
  getCharacterData, 
  matchAllStrokes, 
  calculateWritingScore,
  logHandwritingPractice,
} from '../../services/handwriting';
import type { 
  CharacterData, 
  UserStroke, 
  PracticeMode, 
  PracticePhase,
  WritingResult,
} from '../../types/handwriting';
import { colors, borderRadius, shadows, spacing } from '../../theme';

// ============================================
// Types
// ============================================

interface WritingSessionProps {
  characters: string[];
  initialMode?: PracticeMode;
  onComplete?: (results: WritingResult[]) => void;
  onExit?: () => void;
}

// ============================================
// Constants
// ============================================

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CANVAS_SIZE = Math.min(SCREEN_WIDTH - 48, 320);
const GUIDE_SIZE = 120;

// ============================================
// Main Component
// ============================================

export function WritingSession({
  characters,
  initialMode = 'guided',
  onComplete,
  onExit,
}: WritingSessionProps) {
  // State
  const [currentIndex, setCurrentIndex] = useState(0);
  const [mode, setMode] = useState<PracticeMode>(initialMode);
  const [phase, setPhase] = useState<PracticePhase>('guided');
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  const [results, setResults] = useState<WritingResult[]>([]);
  const [showOverlay, setShowOverlay] = useState(mode === 'guided');
  const [currentResult, setCurrentResult] = useState<WritingResult | null>(null);
  const [startTime, setStartTime] = useState(Date.now());
  const [isFirstPass, setIsFirstPass] = useState(true); // First pass = full character visible
  const [showExitConfirm, setShowExitConfirm] = useState(false); // Exit confirmation dialog
  
  // Refs
  const canvasRef = useRef<WritingCanvasRef>(null);
  
  // Current character data
  const currentChar = characters[currentIndex];
  const characterData = currentChar ? getCharacterData(currentChar) : null;
  
  // Reset when character changes
  useEffect(() => {
    setStrokes([]);
    setCurrentResult(null);
    setPhase(mode === 'guided' ? 'guided' : 'freehand');
    setShowOverlay(mode === 'guided');
    setStartTime(Date.now());
    setIsFirstPass(true); // Reset to first pass for new character
    canvasRef.current?.clearStrokes();
  }, [currentIndex, mode]);
  
  // Auto-submit when all strokes are drawn (fixes stale closure bug)
  useEffect(() => {
    if (mode === 'guided' && characterData && strokes.length >= characterData.strokes.length && strokes.length > 0) {
      // Small delay to let the last stroke render, then auto-submit
      const timer = setTimeout(() => {
        // Match strokes
        const strokeScores = matchAllStrokes(
          strokes,
          characterData.medians,
          CANVAS_SIZE - 32,
          CANVAS_SIZE - 32,
          16
        );
        
        // Calculate score
        const result = calculateWritingScore(
          currentChar,
          strokeScores,
          characterData.strokes.length,
          mode,
          Date.now() - startTime
        );
        
        // Log to analytics
        logHandwritingPractice(result);
        
        setCurrentResult(result);
        setPhase('results');
      }, 400);
      
      return () => clearTimeout(timer);
    }
  }, [strokes.length, mode, characterData, currentChar, startTime]);
  
  // Handle strokes change - simple setter
  const handleStrokesChange = useCallback((newStrokes: UserStroke[]) => {
    setStrokes(newStrokes);
  }, []);
  
  // Clear canvas
  const handleClear = useCallback(() => {
    canvasRef.current?.clearStrokes();
    setStrokes([]);
  }, []);
  
  // Toggle overlay visibility
  const handleToggleOverlay = useCallback(() => {
    setShowOverlay(prev => !prev);
  }, []);
  
  // Submit for scoring
  const handleSubmit = useCallback(() => {
    if (!characterData || strokes.length === 0) return;
    
    // Match strokes
    const strokeScores = matchAllStrokes(
      strokes,
      characterData.medians,
      CANVAS_SIZE - 32, // Inner size (minus padding)
      CANVAS_SIZE - 32,
      16 // Padding
    );
    
    // Calculate score
    const result = calculateWritingScore(
      currentChar,
      strokeScores,
      characterData.strokes.length,
      mode,
      Date.now() - startTime
    );
    
    // Log to analytics
    logHandwritingPractice(result);
    
    setCurrentResult(result);
    setPhase('results');
  }, [characterData, strokes, currentChar, mode, startTime]);
  
  // Try again (same character) - switches to second pass (individual strokes)
  const handleTryAgain = useCallback(() => {
    handleClear();
    setCurrentResult(null);
    setPhase(mode === 'guided' ? 'guided' : 'freehand');
    setStartTime(Date.now());
    setIsFirstPass(false); // Second pass = only show current stroke
  }, [handleClear, mode]);
  
  // Continue to next character
  const handleContinue = useCallback(() => {
    // Save result
    if (currentResult) {
      setResults(prev => [...prev, currentResult]);
    }
    
    // Check if finished
    if (currentIndex >= characters.length - 1) {
      // All done
      const finalResults = currentResult ? [...results, currentResult] : results;
      onComplete?.(finalResults);
    } else {
      // Next character
      setCurrentIndex(prev => prev + 1);
    }
  }, [currentResult, currentIndex, characters.length, results, onComplete]);
  
  // Progress indicator
  const progress = `${currentIndex + 1} / ${characters.length}`;
  
  // Show results phase
  if (phase === 'results' && currentResult) {
    return (
      <Animated.View 
        entering={FadeIn}
        exiting={FadeOut}
        style={styles.container}
      >
        <ScoreDisplay
          result={currentResult}
          onTryAgain={handleTryAgain}
          onContinue={handleContinue}
        />
      </Animated.View>
    );
  }
  
  // Show writing phase
  return (
    <Animated.View 
      entering={SlideInRight}
      exiting={SlideOutLeft}
      style={styles.container}
    >
      {/* Exit Confirmation Dialog */}
      <ExitConfirmation
        isVisible={showExitConfirm}
        onConfirm={() => {
          setShowExitConfirm(false);
          onExit?.();
        }}
        onCancel={() => setShowExitConfirm(false)}
      />
      
      {/* Header - same as vocab/grammar practice */}
      <PracticeHeader
        progress={((currentIndex + 1) / characters.length) * 100}
        onClose={() => setShowExitConfirm(true)}
        onSettings={() => {}} // No settings for now
      />
      
      {/* Character info */}
      <View style={styles.charInfo}>
        <Text style={styles.charDisplay}>{currentChar}</Text>
        {characterData && (
          <Text style={styles.strokeCount}>
            {characterData.strokes.length} strokes
          </Text>
        )}
      </View>
      
      {/* Stroke Guide (guided mode only) */}
      {mode === 'guided' && characterData && showOverlay && (
        <View style={styles.guideContainer}>
          <StrokeGuide
            characterData={characterData}
            currentStrokeIndex={Math.min(strokes.length, characterData.strokes.length - 1)}
            width={GUIDE_SIZE}
            height={GUIDE_SIZE}
          />
        </View>
      )}
      
      {/* Canvas */}
      <View style={styles.canvasWrapper}>
        <WritingCanvasWithRef
          ref={canvasRef}
          characterData={characterData}
          mode={mode}
          size={CANVAS_SIZE}
          showOverlay={showOverlay}
          highlightStrokeIndex={strokes.length}
          onStrokesChange={handleStrokesChange}
          isFirstPass={isFirstPass}
        />
      </View>
      
      {/* Controls */}
      <View style={styles.controls}>
        <TouchableOpacity 
          style={styles.controlButton}
          onPress={handleClear}
        >
          <Trash2 size={20} color={colors.textSecondary} />
          <Text style={styles.controlText}>Clear</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={styles.controlButton}
          onPress={handleToggleOverlay}
        >
          {showOverlay ? (
            <>
              <EyeOff size={20} color={colors.textSecondary} />
              <Text style={styles.controlText}>Hide</Text>
            </>
          ) : (
            <>
              <Eye size={20} color={colors.textSecondary} />
              <Text style={styles.controlText}>Show</Text>
            </>
          )}
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[
            styles.controlButton, 
            styles.submitButton,
            strokes.length === 0 && styles.submitButtonDisabled
          ]}
          onPress={handleSubmit}
          disabled={strokes.length === 0}
        >
          <Check size={20} color={strokes.length > 0 ? colors.textInverted : colors.textTertiary} />
          <Text style={[
            styles.submitText,
            strokes.length === 0 && styles.submitTextDisabled
          ]}>
            Done
          </Text>
        </TouchableOpacity>
      </View>
      
      {/* Mode toggle */}
      <View style={styles.modeToggle}>
        <TouchableOpacity
          style={[styles.modeOption, mode === 'guided' && styles.modeOptionActive]}
          onPress={() => setMode('guided')}
        >
          <HelpCircle size={16} color={mode === 'guided' ? colors.primary : colors.textTertiary} />
          <Text style={[styles.modeOptionText, mode === 'guided' && styles.modeOptionTextActive]}>
            Guided
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeOption, mode === 'freehand' && styles.modeOptionActive]}
          onPress={() => setMode('freehand')}
        >
          <Text style={[styles.modeOptionText, mode === 'freehand' && styles.modeOptionTextActive]}>
            Freehand
          </Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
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
  // Old header styles removed - using PracticeHeader component
  modeBadge: {
    backgroundColor: colors.primaryLight + '20',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  charInfo: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  charDisplay: {
    fontSize: 56,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  strokeCount: {
    fontSize: 14,
    color: colors.textTertiary,
    marginTop: spacing.xs,
  },
  guideContainer: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  canvasWrapper: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  controlButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  controlText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  submitButtonDisabled: {
    backgroundColor: colors.surfaceHighlight,
    borderColor: colors.border,
  },
  submitText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textInverted,
  },
  submitTextDisabled: {
    color: colors.textTertiary,
  },
  modeToggle: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
  },
  modeOptionActive: {
    backgroundColor: colors.primaryLight + '20',
  },
  modeOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textTertiary,
  },
  modeOptionTextActive: {
    color: colors.primary,
  },
});

export default WritingSession;

