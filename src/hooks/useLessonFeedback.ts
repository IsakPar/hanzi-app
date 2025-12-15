/**
 * useLessonFeedback Hook
 * 
 * Provides haptic feedback and sound effects for lesson interactions.
 * Respects user settings (sound/haptic can be toggled off).
 * 
 * Usage:
 *   const { playCorrect, playWrong, playTap } = useLessonFeedback();
 *   playCorrect(); // On correct answer
 *   playWrong();   // On wrong answer
 *   playTap();     // On button press
 */

import { useCallback, useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import { useLessonSettings } from '../context/LessonSettingsContext';

// Sound file imports
// Note: Add correct.mp3 and wrong.mp3 to assets/sounds/
// For now, we'll handle missing sounds gracefully
let SOUNDS: { correct: any; wrong: any } | null = null;
try {
  SOUNDS = {
    correct: require('../../assets/sounds/correct.mp3'),
    wrong: require('../../assets/sounds/wrong.mp3'),
  };
} catch {
  console.log('[useLessonFeedback] Sound files not found - haptics only');
}

interface SoundCache {
  correct: Audio.Sound | null;
  wrong: Audio.Sound | null;
}

export function useLessonFeedback() {
  const { soundEnabled, hapticEnabled } = useLessonSettings();
  const soundsRef = useRef<SoundCache>({ correct: null, wrong: null });
  const loadedRef = useRef(false);

  // Preload sounds on mount
  useEffect(() => {
    if (loadedRef.current || !SOUNDS) return;
    
    const loadSounds = async () => {
      try {
        // Configure audio mode for quick playback
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: false,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
        });

        if (SOUNDS.correct) {
          const { sound: correctSound } = await Audio.Sound.createAsync(
            SOUNDS.correct,
            { shouldPlay: false, volume: 0.5 }
          );
          soundsRef.current.correct = correctSound;
        }
        
        if (SOUNDS.wrong) {
          const { sound: wrongSound } = await Audio.Sound.createAsync(
            SOUNDS.wrong,
            { shouldPlay: false, volume: 0.4 }
          );
          soundsRef.current.wrong = wrongSound;
        }

        loadedRef.current = true;
      } catch (err) {
        console.warn('[useLessonFeedback] Failed to load sounds:', err);
      }
    };

    loadSounds();

    return () => {
      // Cleanup sounds on unmount
      soundsRef.current.correct?.unloadAsync();
      soundsRef.current.wrong?.unloadAsync();
    };
  }, []);

  // Play correct feedback
  const playCorrect = useCallback(async () => {
    // Haptic
    if (hapticEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    
    // Sound
    if (soundEnabled && soundsRef.current.correct) {
      try {
        await soundsRef.current.correct.setPositionAsync(0);
        await soundsRef.current.correct.playAsync();
      } catch (err) {
        // Ignore playback errors
      }
    }
  }, [soundEnabled, hapticEnabled]);

  // Play wrong feedback
  const playWrong = useCallback(async () => {
    // Haptic
    if (hapticEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    
    // Sound
    if (soundEnabled && soundsRef.current.wrong) {
      try {
        await soundsRef.current.wrong.setPositionAsync(0);
        await soundsRef.current.wrong.playAsync();
      } catch (err) {
        // Ignore playback errors
      }
    }
  }, [soundEnabled, hapticEnabled]);

  // Light tap feedback (for button presses)
  const playTap = useCallback(() => {
    if (hapticEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [hapticEnabled]);

  // Medium impact (for selections)
  const playSelect = useCallback(() => {
    if (hapticEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, [hapticEnabled]);

  return {
    playCorrect,
    playWrong,
    playTap,
    playSelect,
  };
}

