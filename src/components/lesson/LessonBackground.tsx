import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width, height } = Dimensions.get('window');

/**
 * LessonBackground - Warm, refined aesthetic
 * 
 * More visible contrast while staying elegant.
 * Warm tones with subtle depth.
 */
export function LessonBackground({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.container}>
      {/* Base Gradient - Warmer, more visible */}
      <LinearGradient
        colors={['#F5F3EF', '#EDE9E3', '#E8E4DC']} // Warmer, more contrast
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* Subtle decorative elements */}
      <View style={[styles.accent, styles.accent1]} />
      <View style={[styles.accent, styles.accent2]} />
      
      {/* Top gradient for depth */}
      <LinearGradient
        colors={['rgba(30, 41, 59, 0.04)', 'transparent']}
        style={styles.inkWash}
      />

      {/* Content */}
      <View style={styles.content}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FEFDFB', // Fallback warm white
  },
  content: {
    flex: 1,
    zIndex: 1,
  },
  inkWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: height * 0.15,
  },
  accent: {
    position: 'absolute',
    borderRadius: 999,
  },
  // Subtle warm rose/vermilion accent - very muted
  accent1: {
    width: width * 0.5,
    height: width * 0.5,
    backgroundColor: '#FEE2E2', // Very light rose
    top: -width * 0.15,
    right: -width * 0.15,
    opacity: 0.25,
  },
  // Subtle jade/sage accent - very muted
  accent2: {
    width: width * 0.4,
    height: width * 0.4,
    backgroundColor: '#D1FAE5', // Very light emerald/jade
    bottom: height * 0.2,
    left: -width * 0.15,
    opacity: 0.2,
  },
});

