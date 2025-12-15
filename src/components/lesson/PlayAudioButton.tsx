/**
 * PlayAudioButton - Simple audio playback button
 * 
 * Clean, minimal design:
 * - Idle: Default color
 * - Loading: Muted color
 * - Playing: Accent color fill
 * - Back to idle when done
 */

import React, { useState, useRef, useCallback } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Audio } from 'expo-av';
import { Volume2 } from 'lucide-react-native';
import { colors } from '../../theme';
import { useLessonFeedback } from '../../hooks/useLessonFeedback';

type AudioState = 'idle' | 'loading' | 'playing';

interface PlayAudioButtonProps {
  audioUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  disabled?: boolean;
}

const SIZES = {
  sm: { button: 36, icon: 18 },
  md: { button: 48, icon: 24 },
  lg: { button: 56, icon: 28 },
};

export function PlayAudioButton({ 
  audioUrl, 
  size = 'md', 
  color = colors.primary,
  disabled = false,
}: PlayAudioButtonProps) {
  const [state, setState] = useState<AudioState>('idle');
  const soundRef = useRef<Audio.Sound | null>(null);
  const { playTap } = useLessonFeedback();
  
  const dimensions = SIZES[size];
  
  const handlePress = useCallback(async () => {
    if (!audioUrl || disabled || state === 'loading') return;
    
    // Haptic feedback
    playTap();
    
    // If already playing, stop
    if (state === 'playing' && soundRef.current) {
      await soundRef.current.stopAsync();
      await soundRef.current.unloadAsync();
      soundRef.current = null;
      setState('idle');
      return;
    }
    
    setState('loading');
    
    try {
      // Clean up previous sound
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      
      // Configure audio
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });
      
      // Load and play
      const { sound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: true, volume: 1.0 }
      );
      
      soundRef.current = sound;
      setState('playing');
      
      // Listen for completion
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setState('idle');
          sound.unloadAsync();
          soundRef.current = null;
        }
      });
      
    } catch (err) {
      console.error('[PlayAudioButton] Playback failed:', err);
      setState('idle');
    }
  }, [audioUrl, disabled, state, playTap]);
  
  // Simple color-based states
  const getButtonStyle = () => {
    if (!audioUrl || disabled) {
      return { 
        backgroundColor: colors.surfaceHighlight, 
        borderColor: colors.border,
      };
    }
    switch (state) {
      case 'loading':
        return { 
          backgroundColor: `${color}10`, 
          borderColor: `${color}40`,
        };
      case 'playing':
        return { 
          backgroundColor: color, 
          borderColor: color,
        };
      default:
        return { 
          backgroundColor: 'white', 
          borderColor: colors.border,
        };
    }
  };
  
  const getIconColor = () => {
    if (!audioUrl || disabled) return colors.textTertiary;
    if (state === 'playing') return 'white';
    if (state === 'loading') return `${color}80`;
    return color;
  };
  
  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={!audioUrl || disabled}
      activeOpacity={0.7}
      style={[
        styles.button,
        {
          width: dimensions.button,
          height: dimensions.button,
          borderRadius: dimensions.button / 2,
        },
        getButtonStyle(),
      ]}
    >
      <Volume2 size={dimensions.icon} color={getIconColor()} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});

