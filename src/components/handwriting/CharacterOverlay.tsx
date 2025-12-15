/**
 * CharacterOverlay Component
 * 
 * Renders the character template using SVG paths.
 * Supports opacity control and stroke highlighting for guided mode.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';
import Animated, { 
  useAnimatedProps, 
  withTiming,
  interpolate,
  useSharedValue,
  withRepeat,
  withSequence,
} from 'react-native-reanimated';
import type { CharacterData } from '../../types/handwriting';
import { colors } from '../../theme';

// ============================================
// Types
// ============================================

interface CharacterOverlayProps {
  characterData: CharacterData;
  width: number;
  height: number;
  opacity?: number;
  highlightStrokeIndex?: number;
  showAllStrokes?: boolean;
  strokeColor?: string;
  highlightColor?: string;
  isFirstPass?: boolean; // First pass = show full character, second pass = only current stroke
}

// Create animated path component
const AnimatedPath = Animated.createAnimatedComponent(Path);

// ============================================
// Stroke Component (Individual)
// ============================================

interface StrokePathProps {
  d: string;
  index: number;
  highlightIndex: number | undefined;
  strokeColor: string;
  highlightColor: string;
  opacity: number;
}

function StrokePath({
  d,
  index,
  highlightIndex,
  strokeColor,
  highlightColor,
  opacity,
}: StrokePathProps) {
  const isHighlighted = highlightIndex === index;
  const pulseAnim = useSharedValue(0);
  
  // Start pulse animation if highlighted (slower, more relaxed)
  React.useEffect(() => {
    if (isHighlighted) {
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1500 }),
          withTiming(0, { duration: 1500 })
        ),
        -1,
        false
      );
    } else {
      pulseAnim.value = 0;
    }
  }, [isHighlighted, pulseAnim]);
  
  const animatedProps = useAnimatedProps(() => {
    const animOpacity = isHighlighted 
      ? interpolate(pulseAnim.value, [0, 1], [0.6, 1])
      : opacity;
    
    return {
      opacity: animOpacity,
    };
  });
  
  // HanziWriter paths are FILLED shapes, not stroked lines!
  return (
    <AnimatedPath
      d={d}
      fill={isHighlighted ? highlightColor : strokeColor}
      stroke="none"
      animatedProps={animatedProps}
    />
  );
}

// ============================================
// Main Component
// ============================================

export function CharacterOverlay({
  characterData,
  width,
  height,
  opacity = 0.3,
  highlightStrokeIndex,
  showAllStrokes = true,
  strokeColor = colors.textTertiary,
  highlightColor = colors.primary,
  isFirstPass = true,
}: CharacterOverlayProps) {
  const { strokes } = characterData;
  
  return (
    <View style={[styles.container, { width, height }]} pointerEvents="none">
      <Svg
        width={width}
        height={height}
        viewBox="0 0 1024 1024"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Flip Y-axis: HanziWriter data has origin at bottom-left, SVG has origin at top-left */}
        <G transform="scale(1, -1) translate(0, -1024)">
          {strokes.map((strokePath, index) => {
            // In non-guided mode (showAllStrokes=true), show all strokes
            if (showAllStrokes) {
              return (
                <StrokePath
                  key={`stroke-${index}`}
                  d={strokePath}
                  index={index}
                  highlightIndex={highlightStrokeIndex}
                  strokeColor={strokeColor}
                  highlightColor={highlightColor}
                  opacity={opacity}
                />
              );
            }
            
            // In guided mode (showAllStrokes=false):
            if (isFirstPass) {
              // FIRST PASS: Show ALL strokes at all times, highlight current stroke
              return (
                <StrokePath
                  key={`stroke-${index}`}
                  d={strokePath}
                  index={index}
                  highlightIndex={highlightStrokeIndex}
                  strokeColor={strokeColor}
                  highlightColor={highlightColor}
                  opacity={opacity}
                />
              );
            } else {
              // SECOND PASS: Only show the current stroke being practiced
              if (index !== highlightStrokeIndex) return null;
              return (
                <StrokePath
                  key={`stroke-${index}`}
                  d={strokePath}
                  index={index}
                  highlightIndex={highlightStrokeIndex}
                  strokeColor={strokeColor}
                  highlightColor={highlightColor}
                  opacity={opacity}
                />
              );
            }
          })}
        </G>
      </Svg>
    </View>
  );
}

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

export default CharacterOverlay;

