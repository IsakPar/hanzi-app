/**
 * WritingCanvas Component
 * 
 * Main canvas that combines CharacterOverlay and StrokeInput.
 * Handles coordinate management and state.
 */

import React, { useState, useCallback } from 'react';
import { StyleSheet, View, Dimensions } from 'react-native';
import { CharacterOverlay } from './CharacterOverlay';
import { StrokeInput } from './StrokeInput';
import type { CharacterData, UserStroke, PracticeMode } from '../../types/handwriting';
import { colors, borderRadius, shadows } from '../../theme';

// ============================================
// Types
// ============================================

interface WritingCanvasProps {
  characterData: CharacterData | null;
  mode: PracticeMode;
  size?: number;
  padding?: number;
  onStrokesChange?: (strokes: UserStroke[]) => void;
  showOverlay?: boolean;
  highlightStrokeIndex?: number;
  disabled?: boolean;
  isFirstPass?: boolean; // First pass = show full character, second pass = only current stroke
}

// ============================================
// Constants
// ============================================

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DEFAULT_SIZE = Math.min(SCREEN_WIDTH - 48, 320);

// ============================================
// Grid Background Component
// ============================================

function GridBackground({ size }: { size: number }) {
  const mid = size / 2;
  
  return (
    <View style={[styles.gridContainer, { width: size, height: size }]}>
      {/* Horizontal center line */}
      <View style={[styles.gridLine, styles.horizontalLine, { top: mid - 0.5 }]} />
      {/* Vertical center line */}
      <View style={[styles.gridLine, styles.verticalLine, { left: mid - 0.5 }]} />
      {/* Diagonal lines */}
      <View 
        style={[
          styles.diagonalLine, 
          { 
            width: Math.sqrt(2) * size, 
            transform: [{ rotate: '45deg' }],
            top: mid,
            left: -(Math.sqrt(2) * size - size) / 2,
          }
        ]} 
      />
      <View 
        style={[
          styles.diagonalLine, 
          { 
            width: Math.sqrt(2) * size, 
            transform: [{ rotate: '-45deg' }],
            top: mid,
            left: -(Math.sqrt(2) * size - size) / 2,
          }
        ]} 
      />
    </View>
  );
}

// ============================================
// Main Component
// ============================================

export function WritingCanvas({
  characterData,
  mode,
  size = DEFAULT_SIZE,
  padding = 16,
  onStrokesChange,
  showOverlay = true,
  highlightStrokeIndex,
  disabled = false,
  isFirstPass = true,
}: WritingCanvasProps) {
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  
  // Handle new stroke completed - use functional update to avoid stale closure
  const handleStrokeEnd = useCallback((stroke: UserStroke) => {
    setStrokes(prev => {
      const newStrokes = [...prev, stroke];
      onStrokesChange?.(newStrokes);
      return newStrokes;
    });
  }, [onStrokesChange]);
  
  // Calculate overlay opacity based on mode
  const overlayOpacity = mode === 'guided' ? 0.4 : mode === 'freehand' ? 0 : 0.25;
  
  // Inner size (excluding padding)
  const innerSize = size - padding * 2;
  
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Background with grid */}
      <View style={[styles.canvasBackground, { width: size, height: size }]}>
        <GridBackground size={size} />
      </View>
      
      {/* Character overlay (template) */}
      {characterData && showOverlay && overlayOpacity > 0 && (
        <View style={[styles.overlayContainer, { padding }]}>
          <CharacterOverlay
            characterData={characterData}
            width={innerSize}
            height={innerSize}
            opacity={overlayOpacity}
            highlightStrokeIndex={mode === 'guided' ? highlightStrokeIndex : undefined}
            showAllStrokes={mode !== 'guided'}
            isFirstPass={isFirstPass}
          />
        </View>
      )}
      
      {/* User stroke input */}
      <View style={[styles.inputContainer, { padding }]}>
        <StrokeInput
          width={innerSize}
          height={innerSize}
          existingStrokes={strokes}
          onStrokeEnd={handleStrokeEnd}
          disabled={disabled}
          strokeColor={colors.textPrimary}
          strokeWidth={16}
        />
      </View>
    </View>
  );
}

// ============================================
// Imperative Handle for Parent Control
// ============================================

export interface WritingCanvasRef {
  clearStrokes: () => void;
  getStrokes: () => UserStroke[];
}

export const WritingCanvasWithRef = React.forwardRef<WritingCanvasRef, WritingCanvasProps>(
  function WritingCanvasWithRef(props, ref) {
    const [strokes, setStrokes] = useState<UserStroke[]>([]);
    
    // Expose methods to parent
    React.useImperativeHandle(ref, () => ({
      clearStrokes: () => {
        setStrokes([]);
        props.onStrokesChange?.([]);
      },
      getStrokes: () => strokes,
    }), [strokes, props]);
    
    const handleStrokeEnd = useCallback((stroke: UserStroke) => {
      setStrokes(prev => {
        const newStrokes = [...prev, stroke];
        props.onStrokesChange?.(newStrokes);
        return newStrokes;
      });
    }, [props.onStrokesChange]);
    
    const { characterData, mode, size = DEFAULT_SIZE, padding = 16, showOverlay = true, highlightStrokeIndex, disabled = false, isFirstPass = true } = props;
    
    const overlayOpacity = mode === 'guided' ? 0.4 : mode === 'freehand' ? 0 : 0.25;
    const innerSize = size - padding * 2;
    
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <View style={[styles.canvasBackground, { width: size, height: size }]}>
          <GridBackground size={size} />
        </View>
        
        {characterData && showOverlay && overlayOpacity > 0 && (
          <View style={[styles.overlayContainer, { padding }]}>
            <CharacterOverlay
              characterData={characterData}
              width={innerSize}
              height={innerSize}
              opacity={overlayOpacity}
              highlightStrokeIndex={mode === 'guided' ? highlightStrokeIndex : undefined}
              showAllStrokes={mode !== 'guided'}
              isFirstPass={isFirstPass}
            />
          </View>
        )}
        
        <View style={[styles.inputContainer, { padding }]}>
          <StrokeInput
            width={innerSize}
            height={innerSize}
            existingStrokes={strokes}
            onStrokeEnd={handleStrokeEnd}
            disabled={disabled}
            strokeColor={colors.textPrimary}
            strokeWidth={16}
          />
        </View>
      </View>
    );
  }
);

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    ...shadows.md,
  },
  canvasBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderColor: colors.border,
  },
  gridContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    overflow: 'hidden',
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: colors.border,
  },
  horizontalLine: {
    width: '100%',
    height: 1,
  },
  verticalLine: {
    height: '100%',
    width: 1,
  },
  diagonalLine: {
    position: 'absolute',
    height: 1,
    backgroundColor: colors.border,
    opacity: 0.5,
  },
  overlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  inputContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

export default WritingCanvas;

