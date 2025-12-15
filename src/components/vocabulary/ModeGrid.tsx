import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { colors, borderRadius, shadows, spacing } from '../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import { VOCAB_MODES } from '../../data/mock';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - spacing.lg * 2 - spacing.md) / 2;

// Import icons manually here to ensure they render (SVGs can't be in mock.ts easily)
import { Sparkles, RotateCcw, Target, PenTool } from 'lucide-react-native';

const ICONS: Record<string, any> = {
  learn: <Sparkles size={24} color="#4F46E5" />,
  review: <RotateCcw size={24} color="#D97706" />,
  test: <Target size={24} color="#DC2626" />,
  writing: <PenTool size={24} color="#0EA5E9" />,
};

interface ModeGridProps {
  activeMode: string;
  onSelectMode: (id: string) => void;
}

export function ModeGrid({ activeMode, onSelectMode }: ModeGridProps) {
  return (
    <View style={styles.gridContainer}>
      {VOCAB_MODES.map((mode) => {
        const isActive = activeMode === mode.id;
        const isBeta = 'isBeta' in mode && mode.isBeta;
        return (
          <TouchableOpacity 
            key={mode.id} 
            style={[styles.gridItem, isActive && styles.activeGridItem]}
            onPress={() => onSelectMode(mode.id)}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={[...mode.gradient]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.gridGradient, !isActive && { opacity: 0.85 }]}
            >
              <View style={styles.gridHeader}>
                <View style={styles.gridIcon}>
                  {ICONS[mode.id]}
                </View>
                {/* Beta Badge */}
                {isBeta && (
                  <View style={styles.betaBadge}>
                    <Text style={styles.betaText}>BETA</Text>
                  </View>
                )}
              </View>
              <View style={styles.gridFooter}>
                <Text style={[styles.gridLabel, { color: mode.text }]}>{mode.label}</Text>
                {'subtitle' in mode && mode.subtitle && (
                  <Text style={[styles.gridSubtitle, { color: mode.text }]}>{mode.subtitle}</Text>
                )}
              </View>
              
              {/* Decorative Circles */}
              <View style={[styles.circle, styles.circle1, { borderColor: mode.color }]} />
              <View style={[styles.circle, styles.circle2, { backgroundColor: mode.color }]} />
            </LinearGradient>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  gridItem: {
    width: CARD_WIDTH,
    height: 110,
    borderRadius: borderRadius.xl,
    ...shadows.sm,
    backgroundColor: colors.surface,
  },
  activeGridItem: {
    transform: [{ scale: 1.02 }],
    ...shadows.md,
    borderColor: colors.border,
  },
  gridGradient: {
    flex: 1,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  gridIcon: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    padding: 8,
    borderRadius: borderRadius.lg,
    zIndex: 10,
  },
  gridFooter: {
    zIndex: 10,
  },
  gridLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
  gridSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    opacity: 0.7,
    marginTop: 2,
  },
  circle: {
    position: 'absolute',
    borderRadius: 999,
  },
  circle1: {
    bottom: -20,
    right: -20,
    width: 80,
    height: 80,
    borderWidth: 1,
    opacity: 0.1,
  },
  circle2: {
    top: -10,
    right: 20,
    width: 40,
    height: 40,
    opacity: 0.05,
  },
  betaBadge: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    zIndex: 10,
  },
  betaText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
});

