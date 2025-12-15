import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, PanResponder, Animated as RNAnimated } from 'react-native';
import { Audio } from 'expo-av';
import { colors, borderRadius, shadows, spacing } from '../../../theme';
import { Volume2, X, Check } from 'lucide-react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, interpolate, runOnJS } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import type { FlashcardResult, PracticeWord } from '../../../types/practice';

const { width } = Dimensions.get('window');
const SWIPE_THRESHOLD = 120;

interface FlashcardModeProps {
  word: PracticeWord;
  onResult: (result: FlashcardResult) => void;
  disabled?: boolean;  // Prevent interactions while submitting
}

export function FlashcardMode({ word, onResult, disabled = false }: FlashcardModeProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const cardStartTimeRef = useRef<number>(Date.now());
  const soundRef = useRef<Audio.Sound | null>(null);
  
  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);
  
  // Reset timer when word changes
  useEffect(() => {
    cardStartTimeRef.current = Date.now();
    setIsFlipped(false);
    flipAnim.value = 0;
    pan.setValue({ x: 0, y: 0 });
    // Unload previous audio
    if (soundRef.current) {
      soundRef.current.unloadAsync();
      soundRef.current = null;
    }
  }, [word.id]);

  // Play word audio
  const playAudio = useCallback(async () => {
    if (!word.audioUrl || isPlayingAudio) return;
    
    try {
      setIsPlayingAudio(true);
      
      // Unload previous sound if any
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }
      
      // Load and play
      const { sound } = await Audio.Sound.createAsync(
        { uri: word.audioUrl },
        { shouldPlay: true }
      );
      soundRef.current = sound;
      
      // Handle playback completion
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlayingAudio(false);
        }
      });
    } catch (err) {
      console.error('[FlashcardMode] Audio playback failed:', err);
      setIsPlayingAudio(false);
    }
  }, [word.audioUrl, isPlayingAudio]);
  
  // Reanimated values for Flip
  const flipAnim = useSharedValue(0);
  
  // Native Animated values for Swipe (PanResponder works best with RN Animated for simple drag)
  const pan = useRef(new RNAnimated.ValueXY()).current;

  const submitResult = (correct: boolean) => {
    if (disabled) return;
    
    const durationMs = Date.now() - cardStartTimeRef.current;
    onResult({
      kind: 'flashcard',
      correct,
      durationMs,
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only enable swipe if moved significantly horizontally and not disabled
        return !disabled && Math.abs(gestureState.dx) > 10;
      },
      onPanResponderMove: RNAnimated.event(
        [null, { dx: pan.x, dy: pan.y }],
        { useNativeDriver: false }
      ),
      onPanResponderRelease: (_, gestureState) => {
        if (disabled) {
          resetPosition();
          return;
        }
        if (gestureState.dx > SWIPE_THRESHOLD) {
          // Swipe Right (Correct)
          forceSwipe('right', true);
        } else if (gestureState.dx < -SWIPE_THRESHOLD) {
          // Swipe Left (Wrong)
          forceSwipe('left', false);
        } else {
          resetPosition();
        }
      },
    })
  ).current;

  const forceSwipe = (direction: 'left' | 'right', correct: boolean) => {
    if (disabled) return;
    
    const x = direction === 'right' ? width + 100 : -width - 100;
    RNAnimated.timing(pan, {
      toValue: { x, y: 0 },
      duration: 250,
      useNativeDriver: false,
    }).start(() => {
      submitResult(correct);
    });
  };

  const resetPosition = () => {
    RNAnimated.spring(pan, {
      toValue: { x: 0, y: 0 },
      useNativeDriver: false,
    }).start();
  };

  const handleFlip = () => {
    if (isFlipped) {
      flipAnim.value = withSpring(0);
    } else {
      flipAnim.value = withSpring(180);
    }
    setIsFlipped(!isFlipped);
  };

  // Reanimated Styles for Flip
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

  // Native Animated Styles for Swipe
  const cardRotate = pan.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ['-10deg', '0deg', '10deg'],
    extrapolate: 'clamp',
  });

  const swipeStyle = {
    transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate: cardRotate }],
  };

  return (
    <View style={styles.container}>
      <RNAnimated.View
        style={[styles.cardWrapper, swipeStyle]}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity activeOpacity={1} onPress={handleFlip} style={{ flex: 1 }}>
          {/* Front */}
          <Animated.View style={[styles.cardFace, styles.cardFront, frontStyle]}>
            <LinearGradient
              colors={['#FFFFFF', '#F8FAFC']}
              style={styles.gradientFill}
            >
              <Text style={styles.hanziLarge}>{word.hanzi}</Text>
              <Text style={styles.hintText}>Tap to flip</Text>
            </LinearGradient>
          </Animated.View>
          
          {/* Back */}
          <Animated.View style={[styles.cardFace, styles.cardBack, backStyle]}>
            <LinearGradient
              colors={['#F0FDFA', '#CCFBF1']}
              style={styles.gradientFill}
            >
              <View style={styles.contentCenter}>
                <Text style={styles.pinyinLarge}>{word.pinyin}</Text>
                <Text style={styles.meaningLarge}>{word.meaning}</Text>
              </View>
              <TouchableOpacity 
                style={[styles.audioBtn, isPlayingAudio && styles.audioBtnPlaying]} 
                onPress={playAudio}
                disabled={isPlayingAudio || !word.audioUrl}
              >
                <Volume2 size={24} color={isPlayingAudio || !word.audioUrl ? colors.textTertiary : colors.primary} />
              </TouchableOpacity>
            </LinearGradient>
          </Animated.View>
        </TouchableOpacity>
      </RNAnimated.View>

      <View style={styles.actionFooter}>
        <TouchableOpacity 
          style={[styles.actionBtn, styles.btnWrong, disabled && styles.btnDisabled]} 
          onPress={() => forceSwipe('left', false)}
          disabled={disabled}
        >
          <X size={28} color={disabled ? "#CBD5E1" : "#EF4444"} />
        </TouchableOpacity>
        <View style={styles.spacer} />
        <TouchableOpacity 
          style={[styles.actionBtn, styles.btnRight, disabled && styles.btnDisabled]} 
          onPress={() => forceSwipe('right', true)}
          disabled={disabled}
        >
          <Check size={28} color={disabled ? "#CBD5E1" : "#10B981"} />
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
    marginBottom: spacing.xl,
  },
  cardFace: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: borderRadius.xl,
    ...shadows.md,
    backgroundColor: 'white',
    overflow: 'hidden',
  },
  gradientFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  cardFront: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardBack: {
    borderWidth: 1,
    borderColor: '#99F6E4', // Emerald 200
  },
  hanziLarge: {
    fontSize: 80,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.lg,
  },
  hintText: {
    fontSize: 14,
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontWeight: '600',
  },
  contentCenter: {
    alignItems: 'center',
  },
  pinyinLarge: {
    fontSize: 36,
    color: '#0D9488', // Emerald 600
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  meaningLarge: {
    fontSize: 28,
    color: '#115E59', // Emerald 800
    textAlign: 'center',
    fontWeight: '500',
  },
  audioBtn: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  audioBtnPlaying: {
    opacity: 0.6,
  },
  actionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: spacing.xxl,
  },
  actionBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
    backgroundColor: 'white',
  },
  btnWrong: {
    borderWidth: 2,
    borderColor: '#FECACA',
  },
  btnRight: {
    borderWidth: 2,
    borderColor: '#A7F3D0',
  },
  spacer: {
    width: 40,
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
