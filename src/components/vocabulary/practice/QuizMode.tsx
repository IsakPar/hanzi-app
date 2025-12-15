import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Vibration } from 'react-native';
import { useSharedValue, useAnimatedStyle, withSequence, withTiming, withRepeat } from 'react-native-reanimated';

import { QuestionCard } from './quiz/QuestionCard';
import { OptionList } from './quiz/OptionList';
import { ContextFeedback } from './quiz/ContextFeedback';

interface QuizModeProps {
  word: any;
  onNext: () => void;
}

export function QuizMode({ word, onNext }: QuizModeProps) {
  const [wrongAnswers, setWrongAnswers] = useState<string[]>([]);
  const [isCorrect, setIsCorrect] = useState(false);
  const [tempCorrectSelection, setTempCorrectSelection] = useState<string | null>(null);

  const shakeTranslateX = useSharedValue(0);

  useEffect(() => {
    setWrongAnswers([]);
    setIsCorrect(false);
    setTempCorrectSelection(null);
    shakeTranslateX.value = 0;
  }, [word]);

  const triggerShake = () => {
    shakeTranslateX.value = withSequence(
      withTiming(-10, { duration: 50 }),
      withRepeat(withTiming(10, { duration: 100 }), 3, true),
      withTiming(0, { duration: 50 })
    );
    Vibration.vibrate(50);
  };

  const handleOptionSelect = (opt: string) => {
    if (isCorrect || tempCorrectSelection) return;

    if (opt === word.meaning) {
      // CORRECT:
      setTempCorrectSelection(opt);
      // Delay to show green check, then switch to context
      setTimeout(() => {
        setIsCorrect(true);
      }, 600);
    } else {
      // WRONG:
      setWrongAnswers(prev => [...prev, opt]);
      triggerShake();
    }
  };

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeTranslateX.value }],
  }));

  return (
    <View style={styles.container}>
      {/* DEBUG MARKER */}
      <Text style={{ position: 'absolute', top: 0, right: 0, color: 'red', fontSize: 10 }}>V2</Text>
      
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
          onNext={onNext}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: 40,
  },
});
