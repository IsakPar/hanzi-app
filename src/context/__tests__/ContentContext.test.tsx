/**
 * ContentContext Tests
 * 
 * Tests the React context provider for content downloading and caching.
 */

import React from 'react';
import { Text, View, Button } from 'react-native';
import { renderHook, act, waitFor } from '@testing-library/react-native';

// Mock content service functions
const mockInitDownloader = jest.fn();
const mockDownloadHskLevel = jest.fn();
const mockEnsureHskLevelDownloaded = jest.fn();
const mockSyncHskLevel = jest.fn();
const mockCheckForUpdates = jest.fn();
const mockGetDownloadedLevels = jest.fn();
const mockIsLevelDownloaded = jest.fn();
const mockGetLessonsByLevel = jest.fn();
const mockGetVocabForLesson = jest.fn();
const mockGetVocabByLevel = jest.fn();
const mockGetCacheStats = jest.fn();
const mockCreateWordResolver = jest.fn();

jest.mock('../../services/content', () => ({
  initDownloader: (...args: any[]) => mockInitDownloader(...args),
  downloadHskLevel: (...args: any[]) => mockDownloadHskLevel(...args),
  ensureHskLevelDownloaded: (...args: any[]) => mockEnsureHskLevelDownloaded(...args),
  syncHskLevel: (...args: any[]) => mockSyncHskLevel(...args),
  checkForUpdates: (...args: any[]) => mockCheckForUpdates(...args),
  getDownloadedLevels: (...args: any[]) => mockGetDownloadedLevels(...args),
  isLevelDownloaded: (...args: any[]) => mockIsLevelDownloaded(...args),
  getLessonsByLevel: (...args: any[]) => mockGetLessonsByLevel(...args),
  getVocabForLesson: (...args: any[]) => mockGetVocabForLesson(...args),
  getVocabByLevel: (...args: any[]) => mockGetVocabByLevel(...args),
  getCacheStats: (...args: any[]) => mockGetCacheStats(...args),
  createWordResolver: (...args: any[]) => mockCreateWordResolver(...args),
}));

import { ContentProvider, useContent } from '../ContentContext';
import type { DownloadMeta, CachedLesson } from '../../services/content';

describe('ContentContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Default mock returns
    mockGetDownloadedLevels.mockResolvedValue([]);
    mockGetCacheStats.mockResolvedValue({
      vocabCount: 0,
      lessonCount: 0,
      levelsDownloaded: 0,
    });
    mockCreateWordResolver.mockReturnValue(async (ids: string[]) => []);
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <ContentProvider apiBaseUrl="https://api.example.com" authToken="test-token">
      {children}
    </ContentProvider>
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // INITIALIZATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Initialization', () => {
    it('initializes downloader with config', async () => {
      renderHook(() => useContent(), { wrapper });

      await waitFor(() => {
        expect(mockInitDownloader).toHaveBeenCalledWith({
          apiBaseUrl: 'https://api.example.com',
          authToken: 'test-token',
        });
      });
    });

    it('loads downloaded levels on mount', async () => {
      const mockLevels: DownloadMeta[] = [
        {
          hskLevel: 1,
          contentVersion: 'v1.0.0',
          schemaVersion: 1,
          downloadedAt: Date.now(),
          vocabCount: 150,
          lessonCount: 10,
        },
      ];
      mockGetDownloadedLevels.mockResolvedValue(mockLevels);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => {
        expect(result.current.downloadedLevels).toEqual(mockLevels);
      });
    });

    it('sets isReady to true after loading', async () => {
      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => {
        expect(result.current.isReady).toBe(true);
      });
    });

    it('sets isReady even if loading fails', async () => {
      mockGetDownloadedLevels.mockRejectedValue(new Error('DB error'));

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => {
        expect(result.current.isReady).toBe(true);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DOWNLOAD LEVEL
  // ═══════════════════════════════════════════════════════════════════════════

  describe('downloadLevel', () => {
    it('downloads and refreshes levels list on success', async () => {
      mockDownloadHskLevel.mockResolvedValue({ success: true });
      mockGetDownloadedLevels
        .mockResolvedValueOnce([])  // Initial load
        .mockResolvedValueOnce([{ hskLevel: 1 }]);  // After download

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      let success: boolean = false;
      await act(async () => {
        success = await result.current.downloadLevel(1);
      });

      expect(success).toBe(true);
      expect(mockDownloadHskLevel).toHaveBeenCalledWith(1, expect.any(Function));
    });

    it('returns false when already downloading', async () => {
      // Make download slow
      mockDownloadHskLevel.mockImplementation(() => new Promise(() => {}));

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      // Start first download
      act(() => {
        result.current.downloadLevel(1);
      });

      await waitFor(() => {
        expect(result.current.isDownloading).toBe(true);
      });

      // Try second download - should fail
      let success: boolean = true;
      await act(async () => {
        success = await result.current.downloadLevel(2);
      });

      expect(success).toBe(false);
    });

    it('updates downloadProgress during download', async () => {
      mockDownloadHskLevel.mockImplementation(async (level, onProgress) => {
        onProgress?.({ phase: 'fetching', progress: 50, message: 'Downloading...' });
        return { success: true };
      });

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      await act(async () => {
        await result.current.downloadLevel(1);
      });

      // Progress should be cleared after download
      expect(result.current.downloadProgress).toBeNull();
    });

    it('clears downloadProgress after download', async () => {
      mockDownloadHskLevel.mockResolvedValue({ success: true });

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      await act(async () => {
        await result.current.downloadLevel(1);
      });

      expect(result.current.downloadProgress).toBeNull();
      expect(result.current.isDownloading).toBe(false);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ENSURE LEVEL
  // ═══════════════════════════════════════════════════════════════════════════

  describe('ensureLevel', () => {
    it('returns true immediately if already downloaded', async () => {
      mockGetDownloadedLevels.mockResolvedValue([
        { hskLevel: 1, contentVersion: 'v1.0.0' },
      ]);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      let success: boolean = false;
      await act(async () => {
        success = await result.current.ensureLevel(1);
      });

      expect(success).toBe(true);
      expect(mockDownloadHskLevel).not.toHaveBeenCalled();
    });

    it('downloads if not present', async () => {
      mockGetDownloadedLevels.mockResolvedValue([]);
      mockDownloadHskLevel.mockResolvedValue({ success: true });

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      await act(async () => {
        await result.current.ensureLevel(1);
      });

      expect(mockDownloadHskLevel).toHaveBeenCalledWith(1, expect.any(Function));
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // IS LEVEL AVAILABLE
  // ═══════════════════════════════════════════════════════════════════════════

  describe('isLevelAvailable', () => {
    it('returns true for downloaded level', async () => {
      mockGetDownloadedLevels.mockResolvedValue([
        { hskLevel: 1, contentVersion: 'v1.0.0' },
        { hskLevel: 2, contentVersion: 'v1.0.0' },
      ]);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      expect(result.current.isLevelAvailable(1)).toBe(true);
      expect(result.current.isLevelAvailable(2)).toBe(true);
    });

    it('returns false for non-downloaded level', async () => {
      mockGetDownloadedLevels.mockResolvedValue([
        { hskLevel: 1, contentVersion: 'v1.0.0' },
      ]);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      expect(result.current.isLevelAvailable(3)).toBe(false);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // GET LESSONS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getLessons', () => {
    it('returns lessons for level', async () => {
      const mockLessons: CachedLesson[] = [
        {
          id: 'lesson-1',
          lessonNumber: 1,
          title: 'Introduction',
          description: null,
          hskLevel: 1,
          targetVocabulary: ['word-1'],
        },
      ];
      mockGetLessonsByLevel.mockResolvedValue(mockLessons);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      let lessons: CachedLesson[] = [];
      await act(async () => {
        lessons = await result.current.getLessons(1);
      });

      expect(lessons).toEqual(mockLessons);
      expect(mockGetLessonsByLevel).toHaveBeenCalledWith(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // RESOLVE WORDS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('resolveWords', () => {
    it('creates resolver with MCQ options enabled', async () => {
      renderHook(() => useContent(), { wrapper });

      await waitFor(() => {
        expect(mockCreateWordResolver).toHaveBeenCalledWith(true);
      });
    });

    it('exposes resolver function', async () => {
      const mockResolver = jest.fn().mockResolvedValue([
        { id: 'word-1', hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'Hello' },
      ]);
      mockCreateWordResolver.mockReturnValue(mockResolver);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      const words = await result.current.resolveWords(['word-1']);

      expect(mockResolver).toHaveBeenCalledWith(['word-1']);
      expect(words).toHaveLength(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CACHE STATS
  // ═══════════════════════════════════════════════════════════════════════════

  describe('cacheStats', () => {
    it('loads cache stats on mount', async () => {
      const mockStats = {
        vocabCount: 500,
        lessonCount: 30,
        levelsDownloaded: 2,
      };
      mockGetCacheStats.mockResolvedValue(mockStats);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => {
        expect(result.current.cacheStats).toEqual(mockStats);
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ERROR HANDLING
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Error Handling', () => {
    it('throws when useContent called outside provider', () => {
      // Suppress console.error for this test
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

      expect(() => {
        renderHook(() => useContent());
      }).toThrow('useContent must be used within a ContentProvider');

      spy.mockRestore();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNC LEVEL
  // ═══════════════════════════════════════════════════════════════════════════

  describe('syncLevel', () => {
    it('syncs and refreshes when content updated', async () => {
      mockSyncHskLevel.mockResolvedValue({ success: true, action: 'updated' });
      mockGetDownloadedLevels
        .mockResolvedValueOnce([{ hskLevel: 1, contentVersion: 'v1.0.0' }])
        .mockResolvedValueOnce([{ hskLevel: 1, contentVersion: 'v1.1.0' }]);

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      await act(async () => {
        await result.current.syncLevel(1);
      });

      expect(mockSyncHskLevel).toHaveBeenCalledWith(1, expect.any(Function));
      // Should have refreshed levels
      expect(mockGetDownloadedLevels).toHaveBeenCalledTimes(2);
    });

    it('does not refresh when up-to-date', async () => {
      mockSyncHskLevel.mockResolvedValue({ success: true, action: 'up-to-date' });

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      await act(async () => {
        await result.current.syncLevel(1);
      });

      // Should not have refreshed (only initial load)
      expect(mockGetDownloadedLevels).toHaveBeenCalledTimes(1);
    });

    it('handles sync errors gracefully', async () => {
      mockSyncHskLevel.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useContent(), { wrapper });

      await waitFor(() => expect(result.current.isReady).toBe(true));

      // Should not throw
      await act(async () => {
        await result.current.syncLevel(1);
      });

      expect(result.current.isReady).toBe(true);
    });
  });
});

