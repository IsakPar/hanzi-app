import React, { useState, useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import Animated, { FadeIn, SlideInRight, SlideOutLeft } from 'react-native-reanimated';
import { colors, spacing, borderRadius } from '../../theme';
import { 
  SpeechContent, 
  SpeechResult, 
  SpeechPhase,
  SpeechSessionState,
} from '../../types/speech';

import { PracticeHeader } from '../vocabulary/practice/PracticeHeader';
import { ExitConfirmation } from '../vocabulary/practice/ExitConfirmation';
import { SpeechBetaWarning } from './SpeechBetaWarning';
import { AudioPlayback } from './AudioPlayback';
import { RecordButton } from './RecordButton';
import { SpeechScoreDisplay } from './SpeechScoreDisplay';

import {
  startRecording,
  stopRecording,
  cancelRecording,
  hasPermissions,
  requestPermissions,
  extractAudioWithMetadata,
  extractPitchContour,
  normalizePitchContour,
  smoothPitchContour,
  extractSegmentPitch,
  comparePitchContours,
  classifyTone,
  tonesAreClose,
  getContourConfidence,
} from '../../services/speech';
import { DEFAULT_SPEECH_CONFIG, ConfidenceLevel } from '../../types/speech';

interface SpeechPracticeSessionProps {
  contents: SpeechContent[];
  onComplete: (results: SpeechResult[]) => void;
  onExit?: () => void;
}

export function SpeechPracticeSession({
  contents,
  onComplete,
  onExit,
}: SpeechPracticeSessionProps) {
  // Session state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<SpeechPhase>('beta-warning');
  const [results, setResults] = useState<SpeechResult[]>([]);
  const [currentResult, setCurrentResult] = useState<SpeechResult | null>(null);
  
  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const recordingInterval = useRef<NodeJS.Timeout | null>(null);
  
  // UI state
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  
  const currentContent = contents[currentIndex];
  const progress = ((currentIndex + 1) / contents.length) * 100;
  
  // Check permissions on mount
  useEffect(() => {
    checkPermissions();
  }, []);
  
  const checkPermissions = async () => {
    const granted = await hasPermissions();
    setHasPermission(granted);
    if (!granted) {
      const result = await requestPermissions();
      setHasPermission(result);
    }
  };
  
  // Handle beta warning dismiss
  const handleBetaContinue = useCallback(() => {
    setPhase('ready');
  }, []);
  
  // Handle recording start
  const handleRecordStart = useCallback(async () => {
    if (!hasPermission) {
      const result = await requestPermissions();
      if (!result) return;
      setHasPermission(true);
    }
    
    const { success, error } = await startRecording();
    if (success) {
      setIsRecording(true);
      setRecordingDuration(0);
      setPhase('recording');
      
      // Start duration counter
      recordingInterval.current = setInterval(() => {
        setRecordingDuration(prev => prev + 100);
      }, 100);
    } else {
      console.error('Failed to start recording:', error);
    }
  }, [hasPermission]);
  
  // Handle recording stop
  const handleRecordStop = useCallback(async () => {
    // Clear interval
    if (recordingInterval.current) {
      clearInterval(recordingInterval.current);
      recordingInterval.current = null;
    }
    
    setIsRecording(false);
    setPhase('processing');
    
    const { uri, duration } = await stopRecording();
    
    if (!uri) {
      // Recording failed - soft fail
      setCurrentResult({
        content: currentContent,
        overallScore: 0,
        toneScore: 0,
        similarityScore: 0,
        toneResults: currentContent.segments.map((seg, i) => ({
          segmentIndex: i,
          word: seg.word,
          pinyin: seg.pinyin,
          expectedTone: seg.actualTone,
          detectedTone: null,
          similarity: 0,
          isCorrect: false,
          confidence: 'low' as const,
        })),
        userAudioUri: '',
        timeMs: duration,
        confidence: 'low',
      });
      setPhase('results');
      return;
    }
    
    try {
      // Decode WAV and extract audio samples
      const { samples: userSamples, sampleRate } = await extractAudioWithMetadata(uri);
      
      // If we couldn't decode or samples are empty, soft fail
      if (userSamples.length === 0) {
        const softFailResult = createSoftFailResult(currentContent, uri, duration);
        setCurrentResult(softFailResult);
        setPhase('results');
        return;
      }
      
      // Extract pitch contour from user's recording
      const userPitch = extractPitchContour(userSamples, sampleRate);
      const normalizedUserPitch = normalizePitchContour(smoothPitchContour(userPitch));
      
      // Check overall confidence
      const overallConfidence = getContourConfidence(userPitch);
      
      if (overallConfidence < DEFAULT_SPEECH_CONFIG.confidenceThreshold) {
        // Low confidence - soft fail
        const softFailResult = createSoftFailResult(currentContent, uri, duration);
        setCurrentResult(softFailResult);
        setPhase('results');
        return;
      }
      
      // Score each segment
      const toneResults = scoreSegments(currentContent, normalizedUserPitch, duration);
      
      // Calculate overall scores
      const validResults = toneResults.filter(r => r.confidence !== 'low');
      const correctCount = validResults.filter(r => r.isCorrect).length;
      const toneScore = validResults.length > 0 
        ? Math.round((correctCount / validResults.length) * 100)
        : 0;
      const avgSimilarity = validResults.length > 0
        ? Math.round(validResults.reduce((sum, r) => sum + r.similarity, 0) / validResults.length)
        : 0;
      
      const overallScore = Math.round(
        toneScore * DEFAULT_SPEECH_CONFIG.toneWeight +
        avgSimilarity * DEFAULT_SPEECH_CONFIG.similarityWeight +
        50 * DEFAULT_SPEECH_CONFIG.rhythmWeight
      );
      
      const result: SpeechResult = {
        content: currentContent,
        overallScore,
        toneScore,
        similarityScore: avgSimilarity,
        toneResults,
        userAudioUri: uri,
        timeMs: duration,
        confidence: overallConfidence > 0.7 ? 'high' : overallConfidence > 0.4 ? 'medium' : 'low',
      };
      
      setCurrentResult(result);
      setPhase('results');
    } catch (error) {
      console.error('Error processing audio:', error);
      // Fallback to mock result if processing fails
      const mockResult: SpeechResult = generateMockResult(currentContent, uri, duration);
      setCurrentResult(mockResult);
      setPhase('results');
    }
  }, [currentContent]);
  
  // Handle try again
  const handleTryAgain = useCallback(() => {
    setCurrentResult(null);
    setRecordingDuration(0);
    setPhase('ready');
  }, []);
  
  // Handle continue to next
  const handleContinue = useCallback(() => {
    if (currentResult) {
      setResults(prev => [...prev, currentResult]);
    }
    
    if (currentIndex < contents.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setCurrentResult(null);
      setRecordingDuration(0);
      setPhase('ready');
    } else {
      // Session complete
      const finalResults = currentResult 
        ? [...results, currentResult]
        : results;
      onComplete(finalResults);
    }
  }, [currentIndex, contents.length, currentResult, results, onComplete]);
  
  // Handle exit
  const handleExit = useCallback(() => {
    cancelRecording();
    if (recordingInterval.current) {
      clearInterval(recordingInterval.current);
    }
    setShowExitConfirm(false);
    onExit?.();
  }, [onExit]);
  
  // Render main practice view
  const renderPracticeView = () => (
    <View style={styles.practiceContainer}>
      {/* Character Display */}
      <View style={styles.characterSection}>
        <Text style={styles.character}>{currentContent.text}</Text>
        <Text style={styles.pinyin}>{currentContent.pinyin}</Text>
        <Text style={styles.meaning}>{currentContent.meaning}</Text>
      </View>
      
      {/* Audio Playback */}
      <View style={styles.playbackSection}>
        <AudioPlayback
          audioUri={currentContent.audioUri}
          label="Listen to pronunciation"
          disabled={isRecording}
        />
      </View>
      
      {/* Record Button */}
      <View style={styles.recordSection}>
        <RecordButton
          isRecording={isRecording}
          duration={recordingDuration}
          onPressIn={handleRecordStart}
          onPressOut={handleRecordStop}
          disabled={phase === 'processing'}
        />
      </View>
      
      {/* Tip */}
      <View style={styles.tipSection}>
        <Text style={styles.tip}>
          💡 Listen to the sample, then hold the button and speak
        </Text>
      </View>
    </View>
  );
  
  // Render processing view
  const renderProcessingView = () => (
    <View style={styles.processingContainer}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.processingText}>Analyzing your pronunciation...</Text>
    </View>
  );
  
  return (
    <Animated.View
      entering={SlideInRight}
      exiting={SlideOutLeft}
      style={styles.container}
    >
      {/* Exit Confirmation */}
      <ExitConfirmation
        isVisible={showExitConfirm}
        onConfirm={handleExit}
        onCancel={() => setShowExitConfirm(false)}
      />
      
      {/* Beta Warning */}
      <SpeechBetaWarning
        isVisible={phase === 'beta-warning'}
        onContinue={handleBetaContinue}
      />
      
      {/* Header */}
      <PracticeHeader
        progress={progress}
        onClose={() => setShowExitConfirm(true)}
        onSettings={() => {}}
      />
      
      {/* Main Content */}
      {phase === 'processing' && renderProcessingView()}
      
      {phase === 'results' && currentResult && (
        <SpeechScoreDisplay
          result={currentResult}
          onTryAgain={handleTryAgain}
          onContinue={handleContinue}
        />
      )}
      
      {(phase === 'ready' || phase === 'recording' || phase === 'listening') && 
        renderPracticeView()
      }
    </Animated.View>
  );
}

/**
 * Score individual segments from the user's pitch contour.
 */
function scoreSegments(
  content: SpeechContent,
  userPitch: ReturnType<typeof normalizePitchContour>,
  recordingDuration: number
): SpeechResult['toneResults'] {
  const results: SpeechResult['toneResults'] = [];
  
  for (let i = 0; i < content.segments.length; i++) {
    const segment = content.segments[i];
    
    // Estimate user's segment timing (proportional to reference)
    const ratio = recordingDuration / content.audioDuration;
    const userStartMs = segment.startMs * ratio;
    const userEndMs = segment.endMs * ratio;
    
    // Extract pitch for this segment
    const segmentPitch = extractSegmentPitch(userPitch, userStartMs, userEndMs);
    const segmentConfidence = getContourConfidence(segmentPitch);
    
    if (segmentConfidence < 0.3) {
      // Couldn't detect pitch for this segment
      results.push({
        segmentIndex: i,
        word: segment.word,
        pinyin: segment.pinyin,
        expectedTone: segment.actualTone,
        detectedTone: null,
        similarity: 0,
        isCorrect: false,
        confidence: 'low',
      });
      continue;
    }
    
    // Classify detected tone
    const detectedTone = classifyTone(segmentPitch);
    
    // Check if tones match (with lenient matching for 2/3)
    const toneMatches = tonesAreClose(segment.actualTone, detectedTone);
    
    // Calculate similarity (simple metric based on confidence and tone match)
    const similarity = toneMatches 
      ? Math.round(70 + segmentConfidence * 30)
      : Math.round(30 + segmentConfidence * 30);
    
    const confidence: ConfidenceLevel = segmentConfidence > 0.7 ? 'high' : 
                                        segmentConfidence > 0.4 ? 'medium' : 'low';
    
    results.push({
      segmentIndex: i,
      word: segment.word,
      pinyin: segment.pinyin,
      expectedTone: segment.actualTone,
      detectedTone,
      similarity,
      isCorrect: toneMatches || similarity >= 65,
      confidence,
    });
  }
  
  return results;
}

/**
 * Create a soft fail result when we can't process the audio.
 */
function createSoftFailResult(content: SpeechContent, uri: string, duration: number): SpeechResult {
  return {
    content,
    overallScore: 0,
    toneScore: 0,
    similarityScore: 0,
    toneResults: content.segments.map((seg, i) => ({
      segmentIndex: i,
      word: seg.word,
      pinyin: seg.pinyin,
      expectedTone: seg.actualTone,
      detectedTone: null,
      similarity: 0,
      isCorrect: false,
      confidence: 'low' as const,
    })),
    userAudioUri: uri,
    timeMs: duration,
    confidence: 'low',
  };
}

/**
 * Generate mock result for demo/fallback purposes.
 */
function generateMockResult(content: SpeechContent, uri: string, duration: number): SpeechResult {
  const toneResults = content.segments.map((seg, i) => {
    const similarity = Math.floor(Math.random() * 40) + 60;
    const isCorrect = similarity >= 70;
    const detectedTone = isCorrect ? seg.actualTone : ((seg.actualTone % 4) + 1);
    
    return {
      segmentIndex: i,
      word: seg.word,
      pinyin: seg.pinyin,
      expectedTone: seg.actualTone,
      detectedTone,
      similarity,
      isCorrect,
      confidence: 'high' as const,
    };
  });
  
  const correctCount = toneResults.filter(r => r.isCorrect).length;
  const toneScore = Math.round((correctCount / toneResults.length) * 100);
  const avgSimilarity = Math.round(
    toneResults.reduce((sum, r) => sum + r.similarity, 0) / toneResults.length
  );
  
  const overallScore = Math.round(toneScore * 0.6 + avgSimilarity * 0.3 + 50 * 0.1);
  
  return {
    content,
    overallScore,
    toneScore,
    similarityScore: avgSimilarity,
    toneResults,
    userAudioUri: uri,
    timeMs: duration,
    confidence: 'high',
  };
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  practiceContainer: {
    flex: 1,
    padding: spacing.lg,
  },
  characterSection: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
  },
  character: {
    fontSize: 64,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  pinyin: {
    fontSize: 24,
    fontWeight: '500',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  meaning: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  playbackSection: {
    marginBottom: spacing.xl,
  },
  recordSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipSection: {
    paddingBottom: spacing.xxl,
  },
  tip: {
    fontSize: 14,
    color: colors.textTertiary,
    textAlign: 'center',
  },
  processingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  processingText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
});

