/**
 * Release Fetcher
 * 
 * Fetches curriculum bundles from R2 storage via the Release Manager API.
 * These bundles contain lessons with blocks ready for offline use.
 */

import type { R2ReleaseInfo, R2Curriculum } from './types';

// API Configuration
const API_BASE = 'https://hanzimaster-backend-v2.isak-parild.workers.dev';

// ═══════════════════════════════════════════════════════════════════
// RELEASE INFO
// ═══════════════════════════════════════════════════════════════════

/**
 * Get latest release info for an HSK level
 */
export async function fetchLatestRelease(hskLevel: number): Promise<R2ReleaseInfo> {
  const url = `${API_BASE}/v1/releases/${hskLevel}/latest`;
  
  console.log('[Releases] Fetching latest release info:', url);
  
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch release info: ${response.status} ${response.statusText}`);
  }
  
  const data = await response.json();
  console.log('[Releases] Latest release:', data);
  
  return data as R2ReleaseInfo;
}

/**
 * Check if a newer version is available
 */
export async function checkForNewVersion(
  hskLevel: number,
  currentVersion: string | null
): Promise<{ hasUpdate: boolean; latestVersion: string | null }> {
  try {
    const release = await fetchLatestRelease(hskLevel);
    
    if (!release.available) {
      return { hasUpdate: false, latestVersion: null };
    }
    
    const hasUpdate = currentVersion !== release.version;
    
    return {
      hasUpdate,
      latestVersion: release.version,
    };
  } catch (err) {
    console.error('[Releases] Failed to check for updates:', err);
    return { hasUpdate: false, latestVersion: null };
  }
}

// ═══════════════════════════════════════════════════════════════════
// CURRICULUM FETCHING
// ═══════════════════════════════════════════════════════════════════

/**
 * Fetch full curriculum for an HSK level
 * Includes units, lessons with blocks, and vocabulary
 */
export async function fetchCurriculum(hskLevel: number): Promise<R2Curriculum> {
  const url = `${API_BASE}/v1/releases/${hskLevel}/curriculum`;
  
  console.log('[Releases] Fetching curriculum:', url);
  
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch curriculum: ${response.status} ${response.statusText}`);
  }
  
  const data = await response.json();
  
  console.log('[Releases] Curriculum fetched:', {
    version: data.version,
    hskLevel: data.hskLevel,
    units: data.units?.length || 0,
    ungroupedLessons: data.ungroupedLessons?.length || 0,
    vocabulary: data.vocabulary?.length || 0,
  });
  
  return data as R2Curriculum;
}

/**
 * Fetch curriculum for a specific version
 */
export async function fetchCurriculumVersion(
  hskLevel: number,
  version: string
): Promise<R2Curriculum> {
  // Remove 'v' prefix if present
  const cleanVersion = version.replace(/^v/, '');
  const url = `${API_BASE}/v1/releases/${hskLevel}/${cleanVersion}/curriculum.json`;
  
  console.log('[Releases] Fetching curriculum version:', url);
  
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch curriculum v${cleanVersion}: ${response.status}`);
  }
  
  return response.json() as Promise<R2Curriculum>;
}

// ═══════════════════════════════════════════════════════════════════
// AUDIO URLS
// ═══════════════════════════════════════════════════════════════════

/**
 * Get the audio URL for a vocabulary item
 */
export function getVocabAudioUrl(
  hskLevel: number,
  version: string,
  audioPath: string
): string {
  const cleanVersion = version.replace(/^v/, '');
  return `${API_BASE}/v1/releases/${hskLevel}/${cleanVersion}/${audioPath}`;
}

/**
 * Get base URL for audio files in a release
 */
export function getAudioBaseUrl(hskLevel: number, version: string): string {
  const cleanVersion = version.replace(/^v/, '');
  return `${API_BASE}/v1/releases/${hskLevel}/${cleanVersion}/audio`;
}

