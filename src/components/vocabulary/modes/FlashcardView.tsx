import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { colors, borderRadius, shadows, spacing } from '../../../theme';
import { X, Check, Volume2 } from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, interpolate } from 'react-native-reanimated';

const { width } = Dimensions.get('window');

interface FlashcardViewProps {
  word: { hanzi: string; pinyin: string; meaning: string };
  onNext: () => void;
}

export function FlashcardView({ word, onNext }: FlashcardViewProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const flipAnim = useSharedValue(0);

  const handleFlip = () => {
    if (isFlipped) {
      flipAnim.value = withSpring(0);
    } else {
      flipAnim.value = withSpring(180);
    }
    setIsFlipped(!isFlipped);
  };

  const handleNext = () => {
    setIsFlipped(false);
    flipAnim.value = 0;
    onNext();
  };

  const frontStyle = useAnimatedStyle(() => {
    const rotateValue = interpolate(flipAnim.value, [0, 180], [0, 180]);
    return {
      transform: [{ rotateY: `${rotateValue}deg` }],
      zIndex: flipAnim.value < 90 ? 1 : 0,
      backfaceVisibility: 'hidden',
    };
  });

  const backStyle = useAnimatedStyle(() => {
    const rotateValue = interpolate(flipAnim.value, [0, 180], [180, 360]);
    return {
      transform: [{ rotateY: `${rotateValue}deg` }],
      zIndex: flipAnim.value > 90 ? 1 : 0,
      backfaceVisibility: 'hidden',
    };
  });

  return (
    <View style={styles.container}>
      <TouchableOpacity activeOpacity={1} onPress={handleFlip} style={styles.cardWrapper}>
        {/* Front */}
        <Animated.View style={[styles.flashCard, frontStyle]}>
          <View style={styles.cardDecoration} />
          <Text style={styles.hanziLarge}>{word.hanzi}</Text>
          <Text style={styles.hintText}>Tap to flip</Text>
        </Animated.View>
        
        {/* Back */}
        <Animated.View style={[styles.flashCard, styles.cardBack, backStyle]}>
          <View style={[styles.cardDecoration, { backgroundColor: '#E0F2FE' }]} />
          <View>
            <Text style={styles.pinyinLarge}>{word.pinyin}</Text>
            <Text style={styles.meaningLarge}>{word.meaning}</Text>
          </View>
          <TouchableOpacity style={styles.audioBtn}>
             <Volume2 size={24} color={colors.primary} />
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>

      <View style={styles.actionFooter}>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#EF4444' }]} onPress={handleNext}>
          <X size={24} color="white" />
          <Text style={styles.actionBtnText}>Forgot</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#10B981' }]} onPress={handleNext}>
          <Check size={24} color="white" />
          <Text style={styles.actionBtnText}>Got it</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardWrapper: {
    width: width - 48,
    height: 420,
  },
  flashCard: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.lg, // Increased shadow
    overflow: 'hidden',
  },
  cardDecoration: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: '#EEF2FF', // Subtle decoration
    opacity: 0.5,
  },
  cardBack: {
    backgroundColor: '#F0FDFA', // Light Emerald tint
    borderColor: '#CCFBF1',
  },
  hanziLarge: {
    fontSize: 80,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  pinyinLarge: {
    fontSize: 36,
    color: colors.primary,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  meaningLarge: {
    fontSize: 28,
    color: colors.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },
  hintText: {
    fontSize: 14,
    color: colors.textTertiary,
    marginTop: spacing.xl,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  audioBtn: {
    marginTop: spacing.xl,
    padding: 16,
    backgroundColor: 'white',
    borderRadius: borderRadius.full,
    ...shadows.sm,
  },
  actionFooter: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xl,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: borderRadius.full,
    ...shadows.md,
  },
  actionBtnText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },
});

