/**
 * StrokeGuide Component
 * 
 * Animated guide showing stroke order and direction.
 * Used in guided practice mode.
 */

import React, { useEffect } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Svg, { Path, Circle, Defs, Marker, G } from 'react-native-svg';
import Animated, { 
  useSharedValue, 
  useAnimatedProps,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import type { CharacterData, StrokeDirection } from '../../types/handwriting';
import { getStrokeDirection } from '../../services/handwriting/stroke-matcher';
import { colors, borderRadius, spacing, shadows } from '../../theme';

// ============================================
// Types
// ============================================

interface StrokeGuideProps {
  characterData: CharacterData;
  currentStrokeIndex: number;
  width: number;
  height: number;
}

// ============================================
// Constants
// ============================================

const DIRECTION_LABELS: Record<StrokeDirection, string> = {
  'left': '← Left',
  'right': 'Right →',
  'up': '↑ Up',
  'down': '↓ Down',
  'diagonal-dr': '↘ Down-Right',
  'diagonal-dl': '↙ Down-Left',
  'diagonal-ur': '↗ Up-Right',
  'diagonal-ul': '↖ Up-Left',
};

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ============================================
// Animated Stroke Preview Component
// ============================================

interface AnimatedStrokeProps {
  strokePath: string;
  median: number[][];
  width: number;
  height: number;
}

function AnimatedStroke({ strokePath, median, width, height }: AnimatedStrokeProps) {
  const progress = useSharedValue(0);
  
  // Animate stroke drawing (slower, more relaxed pace)
  useEffect(() => {
    progress.value = 0;
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 0 }), // Reset instantly
        withTiming(0, { duration: 1000 }) // Longer pause before repeating
      ),
      -1,
      false
    );
  }, [strokePath, progress]);
  
  // Animated position for the moving dot
  const animatedCircleProps = useAnimatedProps(() => {
    if (median.length < 2) return { cx: 0, cy: 0, opacity: 0 };
    
    const idx = Math.floor(progress.value * (median.length - 1));
    const nextIdx = Math.min(idx + 1, median.length - 1);
    const t = (progress.value * (median.length - 1)) % 1;
    
    const x = median[idx][0] + t * (median[nextIdx][0] - median[idx][0]);
    const y = median[idx][1] + t * (median[nextIdx][1] - median[idx][1]);
    
    return {
      cx: x,
      cy: y,
      opacity: progress.value > 0 && progress.value < 1 ? 1 : 0,
    };
  });
  
  // Start and end points for indicators
  const startPoint = median[0] || [0, 0];
  const endPoint = median[median.length - 1] || [0, 0];
  
  // Animated opacity for the stroke shape
  const animatedFillProps = useAnimatedProps(() => {
    return {
      opacity: interpolate(progress.value, [0, 0.5, 1], [0.2, 1, 0.2]),
    };
  });
  
  return (
    <View style={[styles.animatedContainer, { width, height }]}>
      <Svg
        width={width}
        height={height}
        viewBox="0 0 1024 1024"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Flip Y-axis: HanziWriter data has origin at bottom-left, SVG has origin at top-left */}
        <G transform="scale(1, -1) translate(0, -1024)">
          {/* Background stroke shape (dimmed) */}
          <Path
            d={strokePath}
            fill={colors.border}
            stroke="none"
            opacity={0.2}
          />
          
          {/* Animated stroke shape (pulsing effect) */}
          <AnimatedPath
            d={strokePath}
            fill={colors.primary}
            stroke="none"
            animatedProps={animatedFillProps}
          />
          
          {/* Start point indicator (green) */}
          <Circle
            cx={startPoint[0]}
            cy={startPoint[1]}
            r={40}
            fill={colors.success}
          />
          
          {/* End point indicator (red/orange) */}
          <Circle
            cx={endPoint[0]}
            cy={endPoint[1]}
            r={35}
            fill={colors.warning}
            opacity={0.8}
          />
          
          {/* Moving dot along the median path */}
          <AnimatedCircle
            r={25}
            fill={colors.secondary}
            animatedProps={animatedCircleProps}
          />
        </G>
      </Svg>
    </View>
  );
}

// ============================================
// Main Component
// ============================================

export function StrokeGuide({
  characterData,
  currentStrokeIndex,
  width,
  height,
}: StrokeGuideProps) {
  const { strokes, medians } = characterData;
  
  // Safety check
  if (currentStrokeIndex < 0 || currentStrokeIndex >= strokes.length) {
    return null;
  }
  
  const currentStroke = strokes[currentStrokeIndex];
  const currentMedian = medians[currentStrokeIndex];
  const direction = getStrokeDirection(currentMedian);
  const directionLabel = DIRECTION_LABELS[direction];
  
  return (
    <View style={styles.container}>
      {/* Stroke number and direction */}
      <View style={styles.infoBar}>
        <View style={styles.strokeBadge}>
          <Text style={styles.strokeNumber}>Stroke {currentStrokeIndex + 1}</Text>
          <Text style={styles.strokeTotal}>of {strokes.length}</Text>
        </View>
        
        <View style={styles.directionBadge}>
          <Text style={styles.directionText}>{directionLabel}</Text>
        </View>
      </View>
      
      {/* Animated stroke preview */}
      <View style={styles.previewContainer}>
        <AnimatedStroke
          strokePath={currentStroke}
          median={currentMedian}
          width={width}
          height={height}
        />
      </View>
      
      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
          <Text style={styles.legendText}>Start here</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
          <Text style={styles.legendText}>End point</Text>
        </View>
      </View>
    </View>
  );
}

// ============================================
// Styles
// ============================================

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  infoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  strokeBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  strokeNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  strokeTotal: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textTertiary,
  },
  directionBadge: {
    backgroundColor: colors.primaryLight + '20',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
  },
  directionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  previewContainer: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.sm,
  },
  animatedContainer: {
    backgroundColor: colors.surface,
  },
  legend: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    color: colors.textTertiary,
  },
});

export default StrokeGuide;

