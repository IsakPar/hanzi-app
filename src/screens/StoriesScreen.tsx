import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Keyboard,
  TouchableWithoutFeedback,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenWrapper } from '../components/ScreenWrapper';
import { HSKLevelSelector } from '../components/HSKLevelSelector';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { Search, X, Sparkles, ChevronRight } from 'lucide-react-native';
import { StoryCard, type Story as StoryCardData } from '../components/stories/StoryCard';
import { SeriesCarousel } from '../components/stories/SeriesCarousel';
import {
  fetchStoryCatalog,
  getRecommendations,
  getDownloadedStories,
  initStoriesDb,
  type StoryCatalogItem,
  type RecommendResponse,
  type DownloadedStory,
} from '../services/stories';
import { useContent } from '../context/ContentContext';

// Color palette for story cards
const STORY_COLORS = [
  '#6366f1', '#ec4899', '#14b8a6', '#f97316', '#8b5cf6',
  '#06b6d4', '#f43f5e', '#10b981', '#eab308', '#a855f7',
];

function getStoryColor(index: number): string {
  return STORY_COLORS[index % STORY_COLORS.length];
}

// Convert API story to StoryCard format
function catalogToCardData(story: StoryCatalogItem, index: number): StoryCardData {
  return {
    id: story.id,
    title: story.title,
    level: `HSK ${story.hskLevel}`,
    duration: story.estimatedMinutes ? `${story.estimatedMinutes} min` : '5 min',
    imageColor: getStoryColor(index),
    downloaded: false,
  };
}

// Convert downloaded story to StoryCard format
function downloadedToCardData(story: DownloadedStory, index: number): StoryCardData {
  return {
    id: story.id,
    title: story.title,
    level: `HSK ${story.hskLevel}`,
    duration: story.estimatedMinutes ? `${story.estimatedMinutes} min` : '5 min',
    imageColor: getStoryColor(index),
    downloaded: true,
  };
}

export default function StoriesScreen() {
  const navigation = useNavigation();
  const { curriculum, currentLessonId } = useContent();
  
  const [currentLevel, setCurrentLevel] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  
  // Data states
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<StoryCatalogItem[]>([]);
  const [downloads, setDownloads] = useState<DownloadedStory[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendResponse | null>(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [loadingRecs, setLoadingRecs] = useState(false);
  
  // Initialize and load data
  useEffect(() => {
    loadInitialData();
  }, []);

  // Reload when HSK level changes
  useEffect(() => {
    loadCatalog();
  }, [currentLevel]);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      await initStoriesDb();
      await Promise.all([loadCatalog(), loadDownloads()]);
    } catch (err) {
      console.error('[StoriesScreen] Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCatalog = async () => {
    try {
      const response = await fetchStoryCatalog({ hskLevel: currentLevel, limit: 50 });
      setCatalog(response.stories);
    } catch (err) {
      console.error('[StoriesScreen] Failed to load catalog:', err);
      // Keep empty catalog on error
      setCatalog([]);
    }
  };

  const loadDownloads = async () => {
    try {
      const stories = await getDownloadedStories();
      setDownloads(stories);
    } catch (err) {
      console.error('[StoriesScreen] Failed to load downloads:', err);
    }
  };

  const loadRecommendations = async () => {
    // Need a lesson ID for recommendations
    const lessonId = currentLessonId || curriculum?.units?.[0]?.lessons?.[0]?.id;
    if (!lessonId) {
      console.log('[StoriesScreen] No lesson ID available for recommendations');
      return;
    }

    try {
      setLoadingRecs(true);
      const recs = await getRecommendations({
        lessonId,
        contentType: 'story',
        itemsPerTier: 5,
      });
      setRecommendations(recs);
      setShowRecommendations(true);
    } catch (err) {
      console.error('[StoriesScreen] Failed to load recommendations:', err);
      // Show error state or fallback
    } finally {
      setLoadingRecs(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([loadCatalog(), loadDownloads()]);
    if (showRecommendations) {
      await loadRecommendations();
    }
    setRefreshing(false);
  }, [currentLevel, showRecommendations]);

  const handleOutsidePress = () => {
    Keyboard.dismiss();
  };

  const handleStoryPress = (storyId: string) => {
    // Navigate to story player (will implement next)
    (navigation as any).navigate('StoryPlayer', { storyId });
  };

  // Filter stories by search
  const filteredCatalog = searchQuery
    ? catalog.filter(s => 
        s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.topic?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : catalog;

  // Split catalog into sections
  const newArrivals = filteredCatalog.slice(0, 10);
  const allStories = filteredCatalog;

  const renderSection = (
    title: string, 
    data: StoryCardData[], 
    seeAllText = "See All",
    onSeeAll?: () => void
  ) => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <TouchableOpacity onPress={onSeeAll}>
        <Text style={styles.seeAll}>{seeAllText}</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {data.length > 0 ? (
          data.map((story) => (
            <StoryCard 
              key={story.id} 
              story={story} 
              onPress={() => handleStoryPress(String(story.id))}
            />
          ))
        ) : (
          <View style={styles.emptySection}>
            <Text style={styles.emptyText}>No stories available</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );

  const renderRecommendationsButton = () => (
    <TouchableOpacity 
      style={styles.recsButton}
      onPress={loadRecommendations}
      disabled={loadingRecs}
    >
      {loadingRecs ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <>
          <Sparkles size={18} color={colors.primary} />
          <Text style={styles.recsButtonText}>Get Personalized Recommendations</Text>
          <ChevronRight size={16} color={colors.primary} />
        </>
      )}
    </TouchableOpacity>
  );

  const renderRecommendations = () => {
    if (!recommendations) return null;

    const tiers = [
      { key: 'comfort', emoji: '🟢', label: 'Comfort Zone', description: 'You know 95%+ words' },
      { key: 'challenge', emoji: '🟡', label: 'Sweet Spot', description: 'Optimal learning zone' },
      { key: 'stretch', emoji: '🔴', label: 'Stretch Goal', description: 'Use dictionary support' },
    ] as const;

    return (
      <View style={styles.recommendationsContainer}>
        <View style={styles.recsHeader}>
          <View>
            <Text style={styles.recsTitle}>📚 For You</Text>
            <Text style={styles.recsSubtitle}>
              Based on {recommendations.knownWordCount} words you've learned
            </Text>
          </View>
          <TouchableOpacity onPress={() => setShowRecommendations(false)}>
            <Text style={styles.hideRecs}>Browse All</Text>
          </TouchableOpacity>
        </View>

        {tiers.map(tier => {
          const tierData = recommendations.tiers[tier.key];
          if (!tierData?.items?.length) return null;

          return (
            <View key={tier.key} style={styles.tierSection}>
              <View style={styles.tierHeader}>
                <Text style={styles.tierEmoji}>{tier.emoji}</Text>
                <View>
                  <Text style={styles.tierLabel}>{tier.label}</Text>
                  <Text style={styles.tierDesc}>{tier.description}</Text>
                </View>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
                {tierData.items.map((item, i) => (
                  <StoryCard
                    key={item.id}
                    story={{
                      id: item.id,
                      title: item.title,
                      level: `${Math.round(item.comprehension * 100)}% understood`,
                      duration: `${item.unknownCount} new words`,
                      imageColor: getStoryColor(i),
                      downloaded: false,
                    }}
                    onPress={() => handleStoryPress(item.id)}
                  />
                ))}
              </ScrollView>
            </View>
          );
        })}
      </View>
    );
  };

  if (loading) {
    return (
      <ScreenWrapper>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading stories...</Text>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper>
      <TouchableWithoutFeedback onPress={handleOutsidePress}>
        <View style={{ flex: 1 }}>
          <ScrollView 
            showsVerticalScrollIndicator={false} 
            contentContainerStyle={styles.scrollContent} 
            keyboardShouldPersistTaps="handled"
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {/* Header Area */}
            <View style={styles.headerContainer}>
              <View style={styles.headerTopRow}>
                <View>
                  <Text style={[typography.h1, { color: colors.textPrimary }]}>Stories</Text>
                  <Text style={typography.subtitle}>Immerse yourself in context</Text>
                </View>
                
                <HSKLevelSelector 
                  currentLevel={currentLevel} 
                  onChangeLevel={setCurrentLevel}
                />
              </View>
            </View>

            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <View style={styles.searchBar}>
                <Search size={20} color={colors.textTertiary} />
                <TextInput 
                  placeholder="Search stories, topics, or characters..."
                  placeholderTextColor={colors.textTertiary}
                  style={styles.searchInput}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery('')}>
                    <X size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Recommendations Button or Panel */}
            {showRecommendations ? (
              renderRecommendations()
            ) : (
              <View style={styles.recsButtonContainer}>
                {renderRecommendationsButton()}
              </View>
            )}

            {/* Collections */}
            {!showRecommendations && <SeriesCarousel />}

            {/* My Downloads */}
            {downloads.length > 0 && !showRecommendations && (
              renderSection(
                "My Downloads",
                downloads.map((s, i) => downloadedToCardData(s, i)),
                "Manage"
              )
            )}

            {/* Catalog Sections */}
            {!showRecommendations && (
              <>
                {renderSection(
                  "New Arrivals",
                  newArrivals.map((s, i) => catalogToCardData(s, i))
                )}
                {renderSection(
                  "All Stories",
                  allStories.map((s, i) => catalogToCardData(s, i))
                )}
              </>
            )}

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </TouchableWithoutFeedback>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 100,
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
  headerContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    marginBottom: spacing.md, 
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 50,
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border, 
    gap: spacing.sm,
    ...shadows.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.textPrimary,
  },
  recsButtonContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
  },
  recsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.primary + '40',
    gap: spacing.sm,
    ...shadows.sm,
  },
  recsButtonText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  recommendationsContainer: {
    marginBottom: spacing.lg,
  },
  recsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  recsTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  recsSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  hideRecs: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  tierSection: {
    marginBottom: spacing.lg,
  },
  tierHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  tierEmoji: {
    fontSize: 20,
  },
  tierLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  tierDesc: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  section: {
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  seeAll: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
    paddingRight: spacing.lg,
  },
  horizontalScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  emptySection: {
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
});
