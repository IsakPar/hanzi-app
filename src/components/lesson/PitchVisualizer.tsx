/**
 * PitchVisualizer - Line graph overlay for pitch comparison
 * 
 * Shows user's pitch contour overlaid on reference pitch.
 * Uses clean, minimal design with smooth SVG paths.
 */

import React, { useMemo } from 'react';
import { View, StyleSheet, Text, Dimensions } from 'react-native';
import Svg, { Path, Defs, LinearGradient as SvgLinearGradient, Stop, Circle, Rect } from 'react-native-svg';
import { colors, spacing, borderRadius } from '../../theme';
import { PitchContour } from '../../types/speech';
import { SpeechSegment } from '../../types/lesson';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRAPH_HEIGHT = 120;
const GRAPH_PADDING = 16;

interface PitchVisualizerProps {
  /** User's pitch contour */
  userPitch?: PitchContour;
  /** Reference pitch values (optional) */
  referencePitch?: number[];
  /** Segments for syllable markers */
  segments?: SpeechSegment[];
  /** Duration of audio in ms */
  durationMs?: number;
  /** Show word labels */
  showLabels?: boolean;
}

export function PitchVisualizer({
  userPitch,
  referencePitch,
  segments = [],
  durationMs = 1000,
  showLabels = true,
}: PitchVisualizerProps) {
  const graphWidth = SCREEN_WIDTH - spacing.lg * 2;
  const innerWidth = graphWidth - GRAPH_PADDING * 2;
  const innerHeight = GRAPH_HEIGHT - GRAPH_PADDING * 2;
  
  // Generate SVG path from pitch contour
  const userPath = useMemo(() => {
    if (!userPitch || userPitch.frequencies.length === 0) return '';
    
    const { frequencies, times } = userPitch;
    const maxTime = times[times.length - 1] || durationMs;
    
    // Filter to voiced frames only
    const voicedPoints: Array<{ x: number; y: number }> = [];
    
    // Find pitch range for normalization
    const voicedFreqs = frequencies.filter(f => f !== 0);
    if (voicedFreqs.length === 0) return '';
    
    const minPitch = Math.min(...voicedFreqs);
    const maxPitch = Math.max(...voicedFreqs);
    const range = maxPitch - minPitch || 1;
    
    for (let i = 0; i < frequencies.length; i++) {
      if (frequencies[i] !== 0) {
        const x = GRAPH_PADDING + (times[i] / maxTime) * innerWidth;
        // Invert Y (higher pitch = higher on screen)
        const normalizedY = (frequencies[i] - minPitch) / range;
        const y = GRAPH_PADDING + (1 - normalizedY) * innerHeight;
        voicedPoints.push({ x, y });
      }
    }
    
    if (voicedPoints.length < 2) return '';
    
    // Create smooth path
    return createSmoothPath(voicedPoints);
  }, [userPitch, durationMs, innerWidth, innerHeight]);
  
  // Generate reference path
  const refPath = useMemo(() => {
    if (!referencePitch || referencePitch.length === 0) return '';
    
    const voicedFreqs = referencePitch.filter(f => f !== 0);
    if (voicedFreqs.length === 0) return '';
    
    const minPitch = Math.min(...voicedFreqs);
    const maxPitch = Math.max(...voicedFreqs);
    const range = maxPitch - minPitch || 1;
    
    const points: Array<{ x: number; y: number }> = [];
    
    for (let i = 0; i < referencePitch.length; i++) {
      if (referencePitch[i] !== 0) {
        const x = GRAPH_PADDING + (i / referencePitch.length) * innerWidth;
        const normalizedY = (referencePitch[i] - minPitch) / range;
        const y = GRAPH_PADDING + (1 - normalizedY) * innerHeight;
        points.push({ x, y });
      }
    }
    
    if (points.length < 2) return '';
    
    return createSmoothPath(points);
  }, [referencePitch, innerWidth, innerHeight]);
  
  // Segment markers
  const segmentMarkers = useMemo(() => {
    if (segments.length === 0 || !durationMs) return [];
    
    return segments.map((seg, i) => ({
      x: GRAPH_PADDING + (seg.startMs / durationMs) * innerWidth,
      width: ((seg.endMs - seg.startMs) / durationMs) * innerWidth,
      label: seg.word,
    }));
  }, [segments, durationMs, innerWidth]);
  
  if (!userPitch && !referencePitch) {
    return (
      <View style={[styles.container, { width: graphWidth, height: GRAPH_HEIGHT }]}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Record to see your pitch</Text>
        </View>
      </View>
    );
  }
  
  return (
    <View style={[styles.container, { width: graphWidth }]}>
      <Svg width={graphWidth} height={GRAPH_HEIGHT}>
        <Defs>
          <SvgLinearGradient id="userGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="1" />
            <Stop offset="100%" stopColor="#8B5CF6" stopOpacity="1" />
          </SvgLinearGradient>
          <SvgLinearGradient id="refGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor="#94A3B8" stopOpacity="0.5" />
            <Stop offset="100%" stopColor="#94A3B8" stopOpacity="0.5" />
          </SvgLinearGradient>
        </Defs>
        
        {/* Background */}
        <Rect
          x={GRAPH_PADDING - 4}
          y={GRAPH_PADDING - 4}
          width={innerWidth + 8}
          height={innerHeight + 8}
          rx={8}
          fill={colors.surfaceHighlight}
        />
        
        {/* Segment markers */}
        {showLabels && segmentMarkers.map((marker, i) => (
          <Rect
            key={i}
            x={marker.x}
            y={GRAPH_PADDING}
            width={marker.width}
            height={innerHeight}
            fill={i % 2 === 0 ? 'rgba(99, 102, 241, 0.05)' : 'transparent'}
          />
        ))}
        
        {/* Reference path */}
        {refPath && (
          <Path
            d={refPath}
            stroke="url(#refGradient)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray="6,4"
          />
        )}
        
        {/* User path */}
        {userPath && (
          <Path
            d={userPath}
            stroke="url(#userGradient)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        )}
      </Svg>
      
      {/* Word labels below */}
      {showLabels && segments.length > 0 && (
        <View style={styles.labelsContainer}>
          {segmentMarkers.map((marker, i) => (
            <Text
              key={i}
              style={[
                styles.wordLabel,
                { left: marker.x + marker.width / 2 - 12, width: 24 },
              ]}
            >
              {marker.label}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * Create smooth SVG path using quadratic bezier curves
 */
function createSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return '';
  
  let path = `M ${points[0].x} ${points[0].y}`;
  
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    
    // Use quadratic bezier for smoothing
    const cpX = (prev.x + curr.x) / 2;
    const cpY = (prev.y + curr.y) / 2;
    
    if (i === 1) {
      path += ` Q ${prev.x} ${prev.y}, ${cpX} ${cpY}`;
    } else {
      path += ` T ${cpX} ${cpY}`;
    }
  }
  
  // Final point
  const last = points[points.length - 1];
  path += ` L ${last.x} ${last.y}`;
  
  return path;
}

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.md,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.lg,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textTertiary,
  },
  labelsContainer: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: -20,
    left: 0,
    right: 0,
  },
  wordLabel: {
    position: 'absolute',
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

export default PitchVisualizer;

