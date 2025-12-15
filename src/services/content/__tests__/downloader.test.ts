/**
 * Content Downloader Tests
 * 
 * Tests the HSK level download, version checking, and sync logic.
 */

import type { HskLevelDownload, HskLevelVersion } from '../types';

// Mock fetch globally
const mockFetch = jest.fn();
(globalThis as any).fetch = mockFetch;

// Mock cache functions
const mockStoreHskLevel = jest.fn();
const mockGetDownloadMeta = jest.fn();
const mockIsLevelDownloaded = jest.fn();

jest.mock('../cache', () => ({
  storeHskLevel: (...args: any[]) => mockStoreHskLevel(...args),
  getDownloadMeta: (...args: any[]) => mockGetDownloadMeta(...args),
  isLevelDownloaded: (...args: any[]) => mockIsLevelDownloaded(...args),
}));

describe('Content Downloader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  const mockDownloadResponse: HskLevelDownload = {
    hskLevel: 1,
    contentVersion: 'v1.0.0',
    schemaVersion: 1,
    downloadedAt: '2024-01-01T00:00:00Z',
    vocabulary: [
      {
        id: 'ni-hao',
        hanzi: '你好',
        pinyin: 'nǐ hǎo',
        english: 'Hello',
        category: 'greeting',
        hskLevel: 1,
        introLessonIndex: 1,
        wordAudioR2Key: null,
        exampleChinese: null,
        examplePinyin: null,
        exampleEnglish: null,
        exampleAudioR2Key: null,
      },
    ],
    lessons: [
      {
        id: 'lesson-1',
        lessonNumber: 1,
        title: 'Introduction',
        description: 'Basic greetings',
        targetVocabulary: ['ni-hao'],
      },
    ],
    stats: {
      totalWords: 1,
      totalLessons: 1,
    },
  };

  const mockVersionResponse: HskLevelVersion = {
    hskLevel: 1,
    contentVersion: 'v1.0.0',
    vocabCount: 150,
    lessonCount: 10,
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // INITIALIZATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Initialization', () => {
    it('throws if not initialized', async () => {
      const { downloadHskLevel } = await import('../downloader');
      
      await expect(downloadHskLevel(1)).rejects.toThrow('not initialized');
    });

    it('accepts config with auth token', async () => {
      const { initDownloader, downloadHskLevel } = await import('../downloader');
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDownloadResponse),
      });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      initDownloader({
        apiBaseUrl: 'https://api.example.com/v1',
        authToken: 'test-token',
      });

      await downloadHskLevel(1);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/v1/curriculum/hsk/1/download',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-token',
          }),
        })
      );
    });

    it('works without auth token', async () => {
      const { initDownloader, downloadHskLevel } = await import('../downloader');
      
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDownloadResponse),
      });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      initDownloader({
        apiBaseUrl: 'https://api.example.com/v1',
      });

      await downloadHskLevel(1);

      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.not.objectContaining({
            'Authorization': expect.anything(),
          }),
        })
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // DOWNLOAD HSK LEVEL
  // ═══════════════════════════════════════════════════════════════════════════

  describe('downloadHskLevel', () => {
    beforeEach(async () => {
      const { initDownloader } = await import('../downloader');
      initDownloader({ apiBaseUrl: 'https://api.example.com/v1' });
    });

    it('downloads and stores HSK level successfully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDownloadResponse),
      });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      const { downloadHskLevel } = await import('../downloader');
      const result = await downloadHskLevel(1);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/v1/curriculum/hsk/1/download',
        expect.any(Object)
      );
      expect(mockStoreHskLevel).toHaveBeenCalledWith(mockDownloadResponse);
    });

    it('calls progress callback during download', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDownloadResponse),
      });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      const onProgress = jest.fn();
      const { downloadHskLevel } = await import('../downloader');
      await downloadHskLevel(1, onProgress);

      // Should have called progress for each phase
      expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({
        phase: 'fetching',
      }));
      expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({
        phase: 'storing',
      }));
      expect(onProgress).toHaveBeenCalledWith(expect.objectContaining({
        phase: 'complete',
        progress: 100,
      }));
    });

    it('returns error when fetch fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: () => Promise.resolve('Internal Server Error'),
      });

      const { downloadHskLevel } = await import('../downloader');
      const result = await downloadHskLevel(1);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Download failed');
    });

    it('returns error when network fails', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { downloadHskLevel } = await import('../downloader');
      const result = await downloadHskLevel(1);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
    });

    it('returns error when storage fails', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDownloadResponse),
      });
      mockStoreHskLevel.mockRejectedValueOnce(new Error('SQLite error'));

      const { downloadHskLevel } = await import('../downloader');
      const result = await downloadHskLevel(1);

      expect(result.success).toBe(false);
      expect(result.error).toBe('SQLite error');
    });

    it('downloads correct HSK level', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ ...mockDownloadResponse, hskLevel: 3 }),
      });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      const { downloadHskLevel } = await import('../downloader');
      await downloadHskLevel(3);

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.example.com/v1/curriculum/hsk/3/download',
        expect.any(Object)
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // CHECK FOR UPDATES
  // ═══════════════════════════════════════════════════════════════════════════

  describe('checkForUpdates', () => {
    beforeEach(async () => {
      const { initDownloader } = await import('../downloader');
      initDownloader({ apiBaseUrl: 'https://api.example.com/v1' });
    });

    it('detects when download is needed', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce(null);  // Not downloaded
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockVersionResponse),
      });

      const { checkForUpdates } = await import('../downloader');
      const result = await checkForUpdates(1);

      expect(result.needsDownload).toBe(true);
      expect(result.needsUpdate).toBe(false);
      expect(result.localVersion).toBeNull();
      expect(result.remoteVersion).toBe('v1.0.0');
    });

    it('detects when update is needed', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce({
        hskLevel: 1,
        contentVersion: 'v0.9.0',  // Older version
        schemaVersion: 1,
        downloadedAt: Date.now(),
        vocabCount: 100,
        lessonCount: 8,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockVersionResponse),  // v1.0.0
      });

      const { checkForUpdates } = await import('../downloader');
      const result = await checkForUpdates(1);

      expect(result.needsDownload).toBe(false);
      expect(result.needsUpdate).toBe(true);
      expect(result.localVersion).toBe('v0.9.0');
      expect(result.remoteVersion).toBe('v1.0.0');
    });

    it('detects when up-to-date', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce({
        hskLevel: 1,
        contentVersion: 'v1.0.0',  // Same version
        schemaVersion: 1,
        downloadedAt: Date.now(),
        vocabCount: 150,
        lessonCount: 10,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockVersionResponse),
      });

      const { checkForUpdates } = await import('../downloader');
      const result = await checkForUpdates(1);

      expect(result.needsDownload).toBe(false);
      expect(result.needsUpdate).toBe(false);
    });

    it('throws when version check fails', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce(null);
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
      });

      const { checkForUpdates } = await import('../downloader');
      await expect(checkForUpdates(99)).rejects.toThrow('Failed to check version');
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // ENSURE HSK LEVEL DOWNLOADED
  // ═══════════════════════════════════════════════════════════════════════════

  describe('ensureHskLevelDownloaded', () => {
    beforeEach(async () => {
      const { initDownloader } = await import('../downloader');
      initDownloader({ apiBaseUrl: 'https://api.example.com/v1' });
    });

    it('skips download if already downloaded', async () => {
      mockIsLevelDownloaded.mockResolvedValueOnce(true);

      const { ensureHskLevelDownloaded } = await import('../downloader');
      const result = await ensureHskLevelDownloaded(1);

      expect(result.success).toBe(true);
      expect(result.wasDownloaded).toBe(false);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('downloads if not present', async () => {
      mockIsLevelDownloaded.mockResolvedValueOnce(false);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockDownloadResponse),
      });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      const { ensureHskLevelDownloaded } = await import('../downloader');
      const result = await ensureHskLevelDownloaded(1);

      expect(result.success).toBe(true);
      expect(result.wasDownloaded).toBe(true);
      expect(mockFetch).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SYNC HSK LEVEL
  // ═══════════════════════════════════════════════════════════════════════════

  describe('syncHskLevel', () => {
    beforeEach(async () => {
      const { initDownloader } = await import('../downloader');
      initDownloader({ apiBaseUrl: 'https://api.example.com/v1' });
    });

    it('returns up-to-date when no update needed', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce({
        hskLevel: 1,
        contentVersion: 'v1.0.0',
        schemaVersion: 1,
        downloadedAt: Date.now(),
        vocabCount: 150,
        lessonCount: 10,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockVersionResponse),
      });

      const { syncHskLevel } = await import('../downloader');
      const result = await syncHskLevel(1);

      expect(result.success).toBe(true);
      expect(result.action).toBe('up-to-date');
    });

    it('downloads when not present', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce(null);
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockVersionResponse),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockDownloadResponse),
        });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      const { syncHskLevel } = await import('../downloader');
      const result = await syncHskLevel(1);

      expect(result.success).toBe(true);
      expect(result.action).toBe('downloaded');
    });

    it('updates when newer version available', async () => {
      mockGetDownloadMeta.mockResolvedValueOnce({
        hskLevel: 1,
        contentVersion: 'v0.9.0',
        schemaVersion: 1,
        downloadedAt: Date.now(),
        vocabCount: 100,
        lessonCount: 8,
      });
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockVersionResponse),  // v1.0.0
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockDownloadResponse),
        });
      mockStoreHskLevel.mockResolvedValueOnce(undefined);

      const { syncHskLevel } = await import('../downloader');
      const result = await syncHskLevel(1);

      expect(result.success).toBe(true);
      expect(result.action).toBe('updated');
    });

    it('handles sync errors gracefully', async () => {
      mockGetDownloadMeta.mockRejectedValueOnce(new Error('DB error'));

      const { syncHskLevel } = await import('../downloader');
      const result = await syncHskLevel(1);

      expect(result.success).toBe(false);
      expect(result.error).toBe('DB error');
    });
  });
});

