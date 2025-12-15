/**
 * Stories API Service
 * 
 * Fetches stories from the backend for catalog browsing and downloads.
 */

import type {
  StoryCatalogItem,
  StoryCatalogResponse,
  StoryBundle,
  RecommendResponse,
} from './types';

// API Configuration
const API_BASE = 'https://hanzimaster-backend-v2.isak-parild.workers.dev';

// ═══════════════════════════════════════════════════════════════════
// CATALOG
// ═══════════════════════════════════════════════════════════════════

export interface CatalogFilters {
  hskLevel?: number;
  topic?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  limit?: number;
  offset?: number;
}

/**
 * Fetch stories catalog for browsing
 */
export async function fetchStoryCatalog(filters: CatalogFilters = {}): Promise<StoryCatalogResponse> {
  const params = new URLSearchParams();
  
  if (filters.hskLevel) params.set('hsk_level', filters.hskLevel.toString());
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  if (filters.limit) params.set('limit', filters.limit.toString());
  if (filters.offset) params.set('offset', filters.offset.toString());

  const url = `${API_BASE}/v1/mobile/stories?${params.toString()}`;
  console.log('[StoriesAPI] Fetching catalog:', url);

  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch catalog: ${response.status}`);
  }

  const data = await response.json();
  console.log('[StoriesAPI] Catalog fetched:', data.count, 'stories');
  
  return data as StoryCatalogResponse;
}

// ═══════════════════════════════════════════════════════════════════
// DOWNLOAD
// ═══════════════════════════════════════════════════════════════════

/**
 * Download full story content for offline use
 */
export async function downloadStory(storyId: string): Promise<StoryBundle> {
  const url = `${API_BASE}/v1/mobile/stories/${storyId}/download`;
  console.log('[StoriesAPI] Downloading story:', storyId);

  const response = await fetch(url);
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Story not found');
    }
    if (response.status === 403) {
      throw new Error('Story not available');
    }
    throw new Error(`Download failed: ${response.status}`);
  }

  const data = await response.json();
  console.log('[StoriesAPI] Story downloaded:', {
    id: data.story.id,
    title: data.story.title,
    sentences: data.story.sentences?.length || 0,
  });
  
  return data.story as StoryBundle;
}

// ═══════════════════════════════════════════════════════════════════
// RECOMMENDATIONS
// ═══════════════════════════════════════════════════════════════════

export interface RecommendParams {
  lessonId: string;
  contentType?: 'story' | 'audiobook' | 'all';
  itemsPerTier?: number;
}

/**
 * Get personalized story recommendations based on user's vocabulary level
 */
export async function getRecommendations(params: RecommendParams): Promise<RecommendResponse> {
  const url = `${API_BASE}/v1/mobile/stories/recommend`;
  console.log('[StoriesAPI] Fetching recommendations for lesson:', params.lessonId);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      lesson_id: params.lessonId,
      content_type: params.contentType || 'story',
      items_per_tier: params.itemsPerTier || 5,
    }),
  });
  
  if (!response.ok) {
    if (response.status === 503) {
      throw new Error('Recommendations not available');
    }
    throw new Error(`Failed to get recommendations: ${response.status}`);
  }

  const data = await response.json();
  console.log('[StoriesAPI] Recommendations fetched:', {
    knownWords: data.knownWordCount,
    tiers: Object.keys(data.tiers || {}),
  });
  
  return data as RecommendResponse;
}

// ═══════════════════════════════════════════════════════════════════
// MEDIA URLs
// ═══════════════════════════════════════════════════════════════════

/**
 * Get cover image URL for a story
 */
export function getCoverImageUrl(storyId: string): string {
  return `${API_BASE}/v1/mobile/stories/${storyId}/cover`;
}

/**
 * Get audio URL for a sentence
 */
export function getSentenceAudioUrl(storyId: string, sentenceId: string): string {
  return `${API_BASE}/v1/mobile/stories/${storyId}/audio/${sentenceId}`;
}

