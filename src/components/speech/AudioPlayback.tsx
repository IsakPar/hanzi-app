import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import { Play, Pause, Volume2 } from 'lucide-react-native';
import { Audio } from 'expo-av';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
} from 'react-native-reanimated';

interface AudioPlaybackProps {
  audioUri: string;
  label?: string;
  onPlaybackComplete?: () => void;
  disabled?: boolean;
}

export function AudioPlayback({
  audioUri,
  label = 'Play Sample',
  onPlaybackComplete,
  disabled = false,
}: AudioPlaybackProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  
  const waveScale = useSharedValue(1);
  
  // Wave animation when playing
  React.useEffect(() => {
    if (isPlaying) {
      waveScale.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 300 }),
          withTiming(0.9, { duration: 300 }),
          withTiming(1.05, { duration: 300 }),
          withTiming(0.95, { duration: 300 })
        ),
        -1,
        false
      );
    } else {
      waveScale.value = withTiming(1, { duration: 200 });
    }
  }, [isPlaying, waveScale]);
  
  const waveStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: waveScale.value }],
  }));
  
  const handlePress = async () => {
    if (disabled || isLoading) return;
    
    try {
      // If already playing, stop
      if (isPlaying && soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
        setIsPlaying(false);
        return;
      }
      
      setIsLoading(true);
      
      // Load and play
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUri },
        { shouldPlay: true }
      );
      
      soundRef.current = sound;
      setIsPlaying(true);
      setIsLoading(false);
      
      // Listen for completion
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlaying(false);
          soundRef.current = null;
          sound.unloadAsync();
          onPlaybackComplete?.();
        }
      });
    } catch (error) {
      console.error('Error playing audio:', error);
      setIsPlaying(false);
      setIsLoading(false);
    }
  };
  
  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);
  
  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled || isLoading}
      activeOpacity={0.8}
      style={[styles.container, disabled && styles.disabled]}
    >
      <View style={styles.iconContainer}>
        {isPlaying ? (
          <Pause size={20} color={colors.primary} />
        ) : (
          <Play size={20} color={colors.primary} fill={colors.primary} />
        )}
      </View>
      
      {/* Simple wave visualization */}
      <Animated.View style={[styles.waveContainer, waveStyle]}>
        {[...Array(5)].map((_, i) => (
          <View
            key={i}
            style={[
              styles.waveLine,
              { height: 8 + (i % 3) * 6 },
              isPlaying && styles.waveLineActive,
            ]}
          />
        ))}
      </Animated.View>
      
      <Text style={styles.label}>{isLoading ? 'Loading...' : label}</Text>
      
      <Volume2 size={16} color={colors.textTertiary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  disabled: {
    opacity: 0.5,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: `${colors.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flex: 1,
  },
  waveLine: {
    width: 3,
    backgroundColor: colors.border,
    borderRadius: 2,
  },
  waveLineActive: {
    backgroundColor: colors.primary,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
  },
});

