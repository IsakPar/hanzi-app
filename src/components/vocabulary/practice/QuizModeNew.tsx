import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Vibration } from 'react-native';
import { useSharedValue, useAnimatedStyle, withSequence, withTiming, withRepeat } from 'react-native-reanimated';

import { QuestionCard } from './quiz/QuestionCard';
import { OptionList } from './quiz/OptionList';
import { ContextFeedback } from './quiz/ContextFeedback';
import type { McqResult, PracticeWord } from '../../../types/practice';

const MAX_ATTEMPTS = 3;  // After 3 wrong, count as failed (attempts = 4)

interface QuizModeProps {
  word: PracticeWord;
  onResult: (result: McqResult) => void;
  disabled?: boolean;
}

export default function QuizMode({ word, onResult, disabled = false }: QuizModeProps) {
  const [wrongAnswers, setWrongAnswers] = useState<string[]>([]);
  const [isCorrect, setIsCorrect] = useState(false);
  const [tempCorrectSelection, setTempCorrectSelection] = useState<string | null>(null);
  const cardStartTimeRef = useRef<number>(Date.now());

  const shakeTranslateX = useSharedValue(0);

  // Reset state when word changes
  useEffect(() => {
    setWrongAnswers([]);
    setIsCorrect(false);
    setTempCorrectSelection(null);
    shakeTranslateX.value = 0;
    cardStartTimeRef.current = Date.now();
  }, [word.id]);

  const triggerShake = () => {
    shakeTranslateX.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withRepeat(withTiming(10, { duration: 100 }), 3, true),
      withTiming(0, { duration: 50 })
    );
    Vibration.vibrate(50);
  };

  const submitResult = (attempts: number) => {
    if (disabled) return;
    
    const durationMs = Date.now() - cardStartTimeRef.current;
    onResult({
      kind: 'mcq',
      attempts: Math.min(Math.max(attempts, 1), 4),  // Clamp 1-4
      durationMs,
    });
  };

  const handleOptionSelect = (opt: string) => {
    if (disabled || isCorrect || tempCorrectSelection) return;

    if (opt === word.meaning) {
      // Correct answer
      const attempts = wrongAnswers.length + 1;
      setTempCorrectSelection(opt);
      setTimeout(() => {
        setIsCorrect(true);
      }, 600);
    } else {
      // Wrong answer
      const newWrongAnswers = [...wrongAnswers, opt];
      setWrongAnswers(newWrongAnswers);
      triggerShake();
      
      // If 3 wrong answers, move on as failed (attempts = 4)
      if (newWrongAnswers.length >= MAX_ATTEMPTS) {
        setTimeout(() => {
          submitResult(4);  // 4 = failed
        }, 800);
      }
    }
  };

  const handleContinue = () => {
    // Called when user taps continue after seeing context
    const attempts = wrongAnswers.length + 1;  // +1 for the correct answer
    submitResult(attempts);
  };

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeTranslateX.value }],
  }));

  return (
    <View style={styles.container}>
      <QuestionCard hanzi={word.hanzi} pinyin={word.pinyin} />

      {!isCorrect ? (
        <OptionList 
          options={word.options}
          correctOption={word.meaning}
          wrongAnswers={wrongAnswers}
          onSelect={handleOptionSelect}
          shakeStyle={shakeStyle}
          tempCorrectSelection={tempCorrectSelection}
        />
      ) : (
        <ContextFeedback 
          sentence={word.sentence}
          sentencePinyin={word.sentencePinyin}
          sentenceMeaning={word.sentenceMeaning}
          sentenceAudioUrl={word.sentenceAudioUrl}
          onNext={handleContinue}
        />
      )}
    </View>
  );
}

import { Text } from 'react-native'; // Ensure Text is imported for the debug marker

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 40,
  },
});
