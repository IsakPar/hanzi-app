import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Audio } from 'expo-av';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Download,
  Check,
  Volume2,
  BookOpen,
} from 'lucide-react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import {
  getDownloadedStory,
  downloadStory as downloadStoryToDb,
  getDownloadStatus,
  type StorySentence,
  type DownloadedStory,
  type StoryBundle,
  type DownloadProgress,
} from '../services/stories';
import { downloadStory as fetchStory } from '../services/stories/api';
import { useStoryTracking } from '../hooks/useStoryTracking';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function StoryPlayerScreen() {
  const route = useRoute();
  const navigation = useNavigation();
  const { storyId } = route.params as { storyId: string };
  
  // Smart Layer tracking
  const { trackSentenceExposure, trackMcqResult, resetSession } = useStoryTracking(storyId);
  
  // Story data
  const [story, setStory] = useState<DownloadedStory | StoryBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Playback state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  
  // Download state
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  
  // Audio
  const soundRef = useRef<Audio.Sound | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    loadStory();
    return () => {
      // Cleanup audio on unmount
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, [storyId]);

  const loadStory = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if downloaded first
      const status = await getDownloadStatus(storyId);
      setIsDownloaded(status.isDownloaded);

      if (status.isDownloaded) {
        const downloaded = await getDownloadedStory(storyId);
        if (downloaded) {
          setStory(downloaded);
          setLoading(false);
          return;
        }
      }

      // Fetch from API
      const fetched = await fetchStory(storyId);
      setStory(fetched);
    } catch (err) {
      console.error('[StoryPlayer] Failed to load story:', err);
      setError('Failed to load story. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (downloading || isDownloaded) return;

    try {
      setDownloading(true);
      await downloadStoryToDb(storyId, setDownloadProgress);
      setIsDownloaded(true);
    } catch (err) {
      console.error('[StoryPlayer] Download failed:', err);
    } finally {
      setDownloading(false);
      setDownloadProgress(null);
    }
  };

  const currentSentence: StorySentence | null = story?.sentences?.[currentIndex] || null;

  const playCurrentSentence = useCallback(async () => {
    if (!currentSentence?.audioUrl) return;

    try {
      // Unload previous sound
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
      }

      // Load and play new sound
      const { sound } = await Audio.Sound.createAsync(
        { uri: currentSentence.audioUrl },
        { shouldPlay: true }
      );
      soundRef.current = sound;
      setIsPlaying(true);

      // Handle playback completion
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlaying(false);
          
          // Track sentence exposure when audio finishes
          if (story && currentSentence) {
            trackSentenceExposure(currentSentence, story.vocabulary || []);
          }
        }
      });
    } catch (err) {
      console.error('[StoryPlayer] Audio playback failed:', err);
      setIsPlaying(false);
    }
  }, [currentSentence, story, trackSentenceExposure]);

  const togglePlayPause = async () => {
    if (!soundRef.current) {
      await playCurrentSentence();
      return;
    }

    const status = await soundRef.current.getStatusAsync();
    if (status.isLoaded) {
      if (isPlaying) {
        await soundRef.current.pauseAsync();
        setIsPlaying(false);
      } else {
        await soundRef.current.playAsync();
        setIsPlaying(true);
      }
    } else {
      await playCurrentSentence();
    }
  };

  const goToNext = () => {
    if (!story?.sentences) return;
    if (currentIndex < story.sentences.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setIsPlaying(false);
    }
  };

  const goToPrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setIsPlaying(false);
    }
  };

  const goToSentence = (index: number) => {
    setCurrentIndex(index);
    setIsPlaying(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading story...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !story) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error || 'Story not found'}</Text>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={loadStory}
          >
            <Text style={styles.retryText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <ChevronLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>{story.title}</Text>
          <Text style={styles.headerSubtitle}>
            {currentIndex + 1} / {story.sentences.length}
          </Text>
        </View>
        
        <TouchableOpacity 
          style={styles.downloadButton}
          onPress={handleDownload}
          disabled={isDownloaded || downloading}
        >
          {isDownloaded ? (
            <Check size={20} color={colors.success} />
          ) : downloading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Download size={20} color={colors.primary} />
          )}
        </TouchableOpacity>
      </View>

      {/* Current Sentence Display */}
      <View style={styles.sentenceContainer}>
        <View style={styles.chineseContainer}>
          <Text style={styles.chineseText}>{currentSentence?.chinese}</Text>
        </View>
        
        {showPinyin && (
          <Text style={styles.pinyinText}>{currentSentence?.pinyin}</Text>
        )}
        
        {showTranslation && (
          <Text style={styles.englishText}>{currentSentence?.english}</Text>
        )}
      </View>

      {/* Playback Controls */}
      <View style={styles.controlsContainer}>
        <TouchableOpacity
          style={styles.controlButton}
          onPress={goToPrevious}
          disabled={currentIndex === 0}
        >
          <SkipBack 
            size={28} 
            color={currentIndex === 0 ? colors.textTertiary : colors.textPrimary} 
          />
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.playButton}
          onPress={togglePlayPause}
        >
          {isPlaying ? (
            <Pause size={32} color="white" />
          ) : (
            <Play size={32} color="white" style={{ marginLeft: 4 }} />
          )}
        </TouchableOpacity>
        
        <TouchableOpacity
          style={styles.controlButton}
          onPress={goToNext}
          disabled={currentIndex === story.sentences.length - 1}
        >
          <SkipForward 
            size={28} 
            color={currentIndex === story.sentences.length - 1 ? colors.textTertiary : colors.textPrimary} 
          />
        </TouchableOpacity>
      </View>

      {/* Display Options */}
      <View style={styles.optionsRow}>
        <TouchableOpacity
          style={[styles.optionButton, showPinyin && styles.optionActive]}
          onPress={() => setShowPinyin(!showPinyin)}
        >
          <Text style={[styles.optionText, showPinyin && styles.optionTextActive]}>
            Pinyin
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.optionButton, showTranslation && styles.optionActive]}
          onPress={() => setShowTranslation(!showTranslation)}
        >
          <Text style={[styles.optionText, showTranslation && styles.optionTextActive]}>
            Translation
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sentence List */}
      <View style={styles.sentenceListContainer}>
        <Text style={styles.sectionTitle}>All Sentences</Text>
        <ScrollView 
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.sentenceList}
        >
          {story.sentences.map((sentence, index) => (
            <TouchableOpacity
              key={sentence.id}
              style={[
                styles.sentenceItem,
                index === currentIndex && styles.sentenceItemActive,
              ]}
              onPress={() => goToSentence(index)}
            >
              <Text style={styles.sentenceNumber}>{index + 1}</Text>
              <View style={styles.sentenceContent}>
                <Text 
                  style={[
                    styles.sentenceItemChinese,
                    index === currentIndex && styles.sentenceItemActiveText,
                  ]}
                  numberOfLines={1}
                >
                  {sentence.chinese}
                </Text>
                <Text style={styles.sentenceItemEnglish} numberOfLines={1}>
                  {sentence.english}
                </Text>
              </View>
              {sentence.audioUrl && (
                <Volume2 size={16} color={colors.textTertiary} />
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  errorText: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    padding: spacing.sm,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    ...typography.h4,
    color: colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  downloadButton: {
    padding: spacing.sm,
    width: 40,
    alignItems: 'center',
  },
  sentenceContainer: {
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 200,
    justifyContent: 'center',
  },
  chineseContainer: {
    paddingHorizontal: spacing.lg,
  },
  chineseText: {
    fontSize: 32,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
    lineHeight: 48,
  },
  pinyinText: {
    fontSize: 18,
    color: colors.primary,
    textAlign: 'center',
  },
  englishText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  controlsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    paddingVertical: spacing.lg,
  },
  controlButton: {
    padding: spacing.md,
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  optionButton: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionActive: {
    backgroundColor: colors.primary + '20',
    borderColor: colors.primary,
  },
  optionText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  optionTextActive: {
    color: colors.primary,
  },
  sentenceListContainer: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  sectionTitle: {
    ...typography.h4,
    color: colors.textPrimary,
    marginBottom: spacing.md,
  },
  sentenceList: {
    paddingBottom: spacing.xl,
  },
  sentenceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  sentenceItemActive: {
    backgroundColor: colors.primary + '15',
  },
  sentenceNumber: {
    width: 24,
    fontSize: 12,
    color: colors.textTertiary,
    fontWeight: '600',
  },
  sentenceContent: {
    flex: 1,
  },
  sentenceItemChinese: {
    fontSize: 16,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  sentenceItemActiveText: {
    color: colors.primary,
  },
  sentenceItemEnglish: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
});

