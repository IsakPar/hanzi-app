import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { PracticeSession } from '../components/vocabulary/PracticeSession';
import { PracticeType } from '../components/vocabulary/PracticeTypeSelector';
import type { QueueMode } from '../hooks/usePracticeQueue';

type PracticeRouteParams = {
  Practice: {
    mode: string;
    queueMode: QueueMode;
    type: PracticeType;
    hskLevel: number;
    lessonNumber?: number;
    currentLessonIndex?: number;
  };
};

export default function PracticeScreen() {
  const route = useRoute<RouteProp<PracticeRouteParams, 'Practice'>>();
  const navigation = useNavigation();
  
  const { 
    mode, 
    queueMode = 'learn', 
    type, 
    hskLevel = 1,
    lessonNumber,
    currentLessonIndex = 0,
  } = route.params;

  return (
    <View style={styles.container}>
      <PracticeSession 
        mode={mode}
        queueMode={queueMode}
        type={type}
        hskLevel={hskLevel}
        lessonNumber={lessonNumber}
        currentLessonIndex={currentLessonIndex}
        onClose={() => navigation.goBack()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'white',
  },
});

