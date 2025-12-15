import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Audio } from 'expo-av';
import { colors, spacing, borderRadius, shadows } from '../../../../theme';
import { Volume2, ArrowRight } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';

interface ContextFeedbackProps {
  sentence?: string;
  sentencePinyin?: string;
  sentenceMeaning?: string;
  sentenceAudioUrl?: string;
  onNext: () => void;
}

export function ContextFeedback({ 
  sentence, 
  sentencePinyin, 
  sentenceMeaning, 
  sentenceAudioUrl,
  onNext 
}: ContextFeedbackProps) {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  
  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  // Play sentence audio
  const playAudio = useCallback(async () => {
    if (!sentenceAudioUrl || isPlayingAudio) return;
    
    try {
      setIsPlayingAudio(true);
      
      // Unload previous sound if any
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }
      
      // Load and play
      const { sound } = await Audio.Sound.createAsync(
        { uri: sentenceAudioUrl },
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
      console.error('[ContextFeedback] Audio playback failed:', err);
      setIsPlayingAudio(false);
    }
  }, [sentenceAudioUrl, isPlayingAudio]);

  // Always show context card - sentence data should always be present
  // (If missing, user needs to re-download content)
  return (
    <Animated.View 
      style={styles.container}
      entering={FadeInDown.springify()}
    >
      <LinearGradient
        colors={['#F0F9FF', '#E0F2FE']}
        style={styles.card}
      >
        <View style={styles.header}>
          <Text style={styles.label}>CONTEXT</Text>
          <TouchableOpacity 
            style={[styles.audioBtn, isPlayingAudio && styles.audioBtnPlaying]} 
            onPress={playAudio}
            disabled={isPlayingAudio || !sentenceAudioUrl}
          >
            <Volume2 size={20} color={isPlayingAudio || !sentenceAudioUrl ? colors.textTertiary : colors.primary} />
          </TouchableOpacity>
        </View>
        
        {sentence && <Text style={styles.hanzi}>{sentence}</Text>}
        {sentencePinyin && <Text style={styles.pinyin}>{sentencePinyin}</Text>}
        {sentenceMeaning && <Text style={styles.meaning}>{sentenceMeaning}</Text>}

        <TouchableOpacity 
          style={styles.nextBtn}
          activeOpacity={0.8}
          onPress={onNext}
        >
          <Text style={styles.btnText}>Continue</Text>
          <ArrowRight size={20} color="white" />
        </TouchableOpacity>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.sm,
  },
  card: {
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    ...shadows.md,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0284C7',
    letterSpacing: 1,
  },
  audioBtn: {
    padding: 8,
    backgroundColor: 'white',
    borderRadius: borderRadius.full,
  },
  audioBtnPlaying: {
    opacity: 0.6,
  },
  hanzi: {
    fontSize: 24,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    lineHeight: 32,
  },
  pinyin: {
    fontSize: 16,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  meaning: {
    fontSize: 16,
    color: colors.textPrimary,
    fontStyle: 'italic',
    marginBottom: spacing.xl,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
    ...shadows.sm,
  },
  btnText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

