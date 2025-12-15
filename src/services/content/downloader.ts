/**
 * Content Downloader
 * 
 * Handles downloading and storing HSK level content for offline use.
 */

import type { HskLevelDownload, HskLevelVersion } from './types';
import { storeHskLevel, getDownloadMeta, isLevelDownloaded } from './cache';

interface DownloaderConfig {
  apiBaseUrl: string;
  authToken?: string;
}

let config: DownloaderConfig | null = null;

/**
 * Initialize the content downloader with API configuration
 */
export function initDownloader(cfg: DownloaderConfig): void {
  config = cfg;
}

function getConfig(): DownloaderConfig {
  if (!config) {
    throw new Error('ContentDownloader not initialized. Call initDownloader() first.');
  }
  return config;
}

function getHeaders(): HeadersInit {
  const { authToken } = getConfig();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  return headers;
}

// ═══════════════════════════════════════════════════════════
// Version Checking
// ═══════════════════════════════════════════════════════════

/**
 * Check if an HSK level needs to be downloaded/updated
 */
export async function checkForUpdates(hskLevel: number): Promise<{
  needsDownload: boolean;
  needsUpdate: boolean;
  localVersion: string | null;
  remoteVersion: string | null;
  vocabCount: number;
  lessonCount: number;
}> {
  const { apiBaseUrl } = getConfig();
  
  // Get local version
  const localMeta = await getDownloadMeta(hskLevel);
  const localVersion = localMeta?.contentVersion ?? null;

  // Fetch remote version
  const response = await fetch(
    `${apiBaseUrl}/curriculum/hsk/${hskLevel}/version`,
    { headers: getHeaders() }
  );

  if (!response.ok) {
    throw new Error(`Failed to check version: ${response.status}`);
  }

  const remote: HskLevelVersion = await response.json();

  return {
    needsDownload: localVersion === null,
    needsUpdate: localVersion !== null && localVersion !== remote.contentVersion,
    localVersion,
    remoteVersion: remote.contentVersion,
    vocabCount: remote.vocabCount,
    lessonCount: remote.lessonCount,
  };
}

// ═══════════════════════════════════════════════════════════
// Download
// ═══════════════════════════════════════════════════════════

export interface DownloadProgress {
  phase: 'fetching' | 'storing' | 'complete';
  progress: number;  // 0-100
  message: string;
}

/**
 * Download an HSK level for offline use
 */
export async function downloadHskLevel(
  hskLevel: number,
  onProgress?: (progress: DownloadProgress) => void
): Promise<{ success: boolean; error?: string }> {
  const { apiBaseUrl } = getConfig();

  try {
    // Phase 1: Fetch from API
    onProgress?.({
      phase: 'fetching',
      progress: 10,
      message: `Downloading HSK ${hskLevel} content...`,
    });

    const response = await fetch(
      `${apiBaseUrl}/curriculum/hsk/${hskLevel}/download`,
      { headers: getHeaders() }
    );

    if (!response.ok) {
      const error = await response.text();
      return { success: false, error: `Download failed: ${error}` };
    }

    const download: HskLevelDownload = await response.json();

    onProgress?.({
      phase: 'fetching',
      progress: 50,
      message: `Downloaded ${download.stats.totalWords} words, ${download.stats.totalLessons} lessons`,
    });

    // Phase 2: Store in SQLite
    onProgress?.({
      phase: 'storing',
      progress: 60,
      message: 'Saving to device...',
    });

    await storeHskLevel(download);

    onProgress?.({
      phase: 'storing',
      progress: 90,
      message: 'Indexing content...',
    });

    // Phase 3: Complete
    onProgress?.({
      phase: 'complete',
      progress: 100,
      message: `HSK ${hskLevel} ready for offline use!`,
    });

    console.log('[ContentDownloader] Downloaded HSK', hskLevel, {
      words: download.stats.totalWords,
      lessons: download.stats.totalLessons,
      version: download.contentVersion,
    });

    return { success: true };
  } catch (err) {
    console.error('[ContentDownloader] Download failed:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}

/**
 * Download an HSK level only if not already downloaded
 */
export async function ensureHskLevelDownloaded(
  hskLevel: number,
  onProgress?: (progress: DownloadProgress) => void
): Promise<{ success: boolean; wasDownloaded: boolean; error?: string }> {
  const alreadyDownloaded = await isLevelDownloaded(hskLevel);
  
  if (alreadyDownloaded) {
    console.log('[ContentDownloader] HSK', hskLevel, 'already downloaded');
    return { success: true, wasDownloaded: false };
  }

  const result = await downloadHskLevel(hskLevel, onProgress);
  return { ...result, wasDownloaded: result.success };
}

/**
 * Download and update an HSK level if newer version available
 */
export async function syncHskLevel(
  hskLevel: number,
  onProgress?: (progress: DownloadProgress) => void
): Promise<{
  success: boolean;
  action: 'downloaded' | 'updated' | 'up-to-date';
  error?: string;
}> {
  try {
    const status = await checkForUpdates(hskLevel);

    if (status.needsDownload) {
      const result = await downloadHskLevel(hskLevel, onProgress);
      return {
        success: result.success,
        action: 'downloaded',
        error: result.error,
      };
    }

    if (status.needsUpdate) {
      const result = await downloadHskLevel(hskLevel, onProgress);
      return {
        success: result.success,
        action: 'updated',
        error: result.error,
      };
    }

    return { success: true, action: 'up-to-date' };
  } catch (err) {
    return {
      success: false,
      action: 'downloaded',
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}

