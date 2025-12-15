/**
 * StrokeInput Component
 * 
 * Captures user touch input and renders strokes in real-time.
 * Uses PanResponder for gesture handling.
 */

import React, { useRef, useCallback } from 'react';
import { StyleSheet, View, PanResponder, GestureResponderEvent } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';
import type { Point, UserStroke } from '../../types/handwriting';
import { colors } from '../../theme';

// ============================================
// Types
// ============================================

interface StrokeInputProps {
  width: number;
  height: number;
  strokeColor?: string;
  strokeWidth?: number;
  onStrokeStart?: () => void;
  onStrokeEnd?: (stroke: UserStroke) => void;
  disabled?: boolean;
  existingStrokes?: UserStroke[];
}

// ============================================
// Utilities
// ============================================

function generateStrokeId(): string {
  return `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
}

function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    // Single point - draw a dot
    const p = points[0];
    return `M ${p.x} ${p.y} L ${p.x + 0.1} ${p.y + 0.1}`;
  }
  
  // Build smooth path using quadratic curves
  let path = `M ${points[0].x} ${points[0].y}`;
  
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    
    // Calculate control point for smooth curve
    const midX = (p1.x + p2.x) / 2;
    const midY = (p1.y + p2.y) / 2;
    
    path += ` Q ${p1.x} ${p1.y} ${midX} ${midY}`;
  }
  
  // Add final segment
  if (points.length > 1) {
    const last = points[points.length - 1];
    path += ` L ${last.x} ${last.y}`;
  }
  
  return path;
}

// ============================================
// Main Component
// ============================================

export function StrokeInput({
  width,
  height,
  strokeColor = colors.primary,
  strokeWidth = 8,
  onStrokeStart,
  onStrokeEnd,
  disabled = false,
  existingStrokes = [],
}: StrokeInputProps) {
  // Current stroke being drawn
  const currentPoints = useRef<Point[]>([]);
  const currentStrokeId = useRef<string>('');
  const strokeStartTime = useRef<number>(0);
  
  // Force re-render when stroke updates
  const [currentPath, setCurrentPath] = React.useState<string>('');
  
  // Extract coordinates from touch event
  const getPoint = useCallback((event: GestureResponderEvent): Point => {
    const { locationX, locationY } = event.nativeEvent;
    return { x: locationX, y: locationY };
  }, []);
  
  // PanResponder for gesture handling
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onMoveShouldSetPanResponder: () => !disabled,
      
      onPanResponderGrant: (event) => {
        if (disabled) return;
        
        // Start new stroke
        currentStrokeId.current = generateStrokeId();
        strokeStartTime.current = Date.now();
        currentPoints.current = [getPoint(event)];
        setCurrentPath(pointsToSvgPath(currentPoints.current));
        
        onStrokeStart?.();
      },
      
      onPanResponderMove: (event) => {
        if (disabled || currentPoints.current.length === 0) return;
        
        const point = getPoint(event);
        
        // Only add point if moved enough (avoid duplicates)
        const lastPoint = currentPoints.current[currentPoints.current.length - 1];
        const dx = point.x - lastPoint.x;
        const dy = point.y - lastPoint.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance >= 2) { // Min 2px movement
          currentPoints.current.push(point);
          setCurrentPath(pointsToSvgPath(currentPoints.current));
        }
      },
      
      onPanResponderRelease: () => {
        if (disabled || currentPoints.current.length === 0) return;
        
        // Complete stroke
        const stroke: UserStroke = {
          id: currentStrokeId.current,
          points: [...currentPoints.current],
          startTime: strokeStartTime.current,
          endTime: Date.now(),
        };
        
        onStrokeEnd?.(stroke);
        
        // Clear current stroke
        currentPoints.current = [];
        currentStrokeId.current = '';
        setCurrentPath('');
      },
      
      onPanResponderTerminate: () => {
        // Gesture was interrupted
        currentPoints.current = [];
        currentStrokeId.current = '';
        setCurrentPath('');
      },
    })
  ).current;
  
  return (
    <View 
      style={[styles.container, { width, height }]}
      {...panResponder.panHandlers}
    >
      <Svg width={width} height={height}>
        <G>
          {/* Render existing strokes */}
          {existingStrokes.map((stroke, index) => (
            <Path
              key={stroke.id || `existing-${index}`}
              d={pointsToSvgPath(stroke.points)}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          
          {/* Render current stroke being drawn */}
          {currentPath && (
            <Path
              d={currentPath}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.8}
            />
          )}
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

export default StrokeInput;

