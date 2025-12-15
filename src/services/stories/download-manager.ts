/**
 * Stories Download Manager
 * 
 * Manages offline story storage with:
 * - SQLite persistence for story content
 * - 30-day offline grace period
 * - Auto-expiry if no server ping
 * - Download progress tracking
 */

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system';
import { downloadStory as fetchStory } from './api';
import type {
  StoryBundle,
  DownloadedStory,
  DownloadProgress,
  DownloadStatus,
} from './types';

// Constants
const DB_NAME = 'hanzimaster_stories.db';
const EXPIRY_DAYS = 30;
const EXPIRY_MS = EXPIRY_DAYS * 24 * 60 * 60 * 1000;

// Database instance
let db: SQLite.SQLiteDatabase | null = null;

// ═══════════════════════════════════════════════════════════════════
// DATABASE INITIALIZATION
// ═══════════════════════════════════════════════════════════════════

/**
 * Initialize the stories database
 */
export async function initStoriesDb(): Promise<void> {
  if (db) return;

  db = await SQLite.openDatabaseAsync(DB_NAME);
  
  // Create stories table
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS downloaded_stories (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      subtitle TEXT,
      author TEXT,
      description TEXT,
      topic TEXT,
      hsk_level INTEGER NOT NULL,
      difficulty TEXT,
      estimated_minutes INTEGER,
      access_tier TEXT NOT NULL,
      
      -- Full content (JSON)
      sentences TEXT NOT NULL,
      vocabulary TEXT NOT NULL,
      practice_blocks TEXT NOT NULL,
      questions TEXT NOT NULL,
      
      -- Timestamps
      downloaded_at INTEGER NOT NULL,
      last_accessed_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      size_bytes INTEGER NOT NULL,
      
      -- Metadata
      bundle_version INTEGER NOT NULL
    );
    
    CREATE INDEX IF NOT EXISTS idx_stories_expires 
      ON downloaded_stories(expires_at);
    
    CREATE INDEX IF NOT EXISTS idx_stories_last_accessed 
      ON downloaded_stories(last_accessed_at);
  `);

  console.log('[DownloadManager] Database initialized');
  
  // Clean up expired stories on init
  await cleanupExpiredStories();
}

/**
 * Ensure database is ready
 */
async function ensureDb(): Promise<SQLite.SQLiteDatabase> {
  if (!db) {
    await initStoriesDb();
  }
  return db!;
}

// ═══════════════════════════════════════════════════════════════════
// DOWNLOAD OPERATIONS
// ═══════════════════════════════════════════════════════════════════

/**
 * Download a story for offline use
 */
export async function downloadStory(
  storyId: string,
  onProgress?: (progress: DownloadProgress) => void
): Promise<DownloadedStory> {
  const database = await ensureDb();
  const now = Date.now();

  try {
    // Phase 1: Fetch from API
    onProgress?.({
      phase: 'fetching',
      progress: 10,
      message: 'Downloading story...',
    });

    const bundle = await fetchStory(storyId);

    onProgress?.({
      phase: 'fetching',
      progress: 50,
      message: `Downloaded "${bundle.title}"`,
    });

    // Phase 2: Store in database
    onProgress?.({
      phase: 'storing',
      progress: 60,
      message: 'Saving for offline...',
    });

    const downloadedStory: DownloadedStory = {
      ...bundle,
      localDownloadedAt: now,
      lastAccessedAt: now,
      expiresAt: now + EXPIRY_MS,
      sizeBytes: estimateSize(bundle),
    };

    await database.runAsync(
      `INSERT OR REPLACE INTO downloaded_stories 
        (id, title, subtitle, author, description, topic, hsk_level, difficulty,
         estimated_minutes, access_tier, sentences, vocabulary, practice_blocks,
         questions, downloaded_at, last_accessed_at, expires_at, size_bytes, bundle_version)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        downloadedStory.id,
        downloadedStory.title,
        downloadedStory.subtitle,
        downloadedStory.author,
        downloadedStory.description,
        downloadedStory.topic,
        downloadedStory.hskLevel,
        downloadedStory.difficulty,
        downloadedStory.estimatedMinutes,
        downloadedStory.accessTier,
        JSON.stringify(downloadedStory.sentences),
        JSON.stringify(downloadedStory.vocabulary),
        JSON.stringify(downloadedStory.practiceBlocks),
        JSON.stringify(downloadedStory.questions),
        downloadedStory.localDownloadedAt,
        downloadedStory.lastAccessedAt,
        downloadedStory.expiresAt,
        downloadedStory.sizeBytes,
        downloadedStory.bundleVersion,
      ]
    );

    onProgress?.({
      phase: 'complete',
      progress: 100,
      message: 'Ready for offline listening!',
    });

    console.log('[DownloadManager] Story saved:', storyId);
    return downloadedStory;
  } catch (err) {
    console.error('[DownloadManager] Download failed:', err);
    throw err;
  }
}

/**
 * Delete a downloaded story
 */
export async function deleteStory(storyId: string): Promise<void> {
  const database = await ensureDb();
  await database.runAsync('DELETE FROM downloaded_stories WHERE id = ?', [storyId]);
  console.log('[DownloadManager] Story deleted:', storyId);
}

// ═══════════════════════════════════════════════════════════════════
// QUERY OPERATIONS
// ═══════════════════════════════════════════════════════════════════

/**
 * Get all downloaded stories
 */
export async function getDownloadedStories(): Promise<DownloadedStory[]> {
  const database = await ensureDb();
  
  const rows = await database.getAllAsync<any>(
    'SELECT * FROM downloaded_stories ORDER BY last_accessed_at DESC'
  );

  return rows.map(rowToStory);
}

/**
 * Get a downloaded story by ID
 */
export async function getDownloadedStory(storyId: string): Promise<DownloadedStory | null> {
  const database = await ensureDb();
  
  const row = await database.getFirstAsync<any>(
    'SELECT * FROM downloaded_stories WHERE id = ?',
    [storyId]
  );

  if (!row) return null;
  
  // Update last accessed time
  await database.runAsync(
    'UPDATE downloaded_stories SET last_accessed_at = ? WHERE id = ?',
    [Date.now(), storyId]
  );

  return rowToStory(row);
}

/**
 * Check if a story is downloaded
 */
export async function getDownloadStatus(storyId: string): Promise<DownloadStatus> {
  const database = await ensureDb();
  
  const row = await database.getFirstAsync<{ expires_at: number }>(
    'SELECT expires_at FROM downloaded_stories WHERE id = ?',
    [storyId]
  );

  if (!row) {
    return { isDownloaded: false, expiresAt: null, daysRemaining: null };
  }

  const now = Date.now();
  const daysRemaining = Math.ceil((row.expires_at - now) / (24 * 60 * 60 * 1000));

  return {
    isDownloaded: true,
    expiresAt: row.expires_at,
    daysRemaining: Math.max(0, daysRemaining),
  };
}

/**
 * Get total storage used by downloaded stories
 */
export async function getStorageUsed(): Promise<{ count: number; bytes: number }> {
  const database = await ensureDb();
  
  const result = await database.getFirstAsync<{ count: number; total: number }>(
    'SELECT COUNT(*) as count, COALESCE(SUM(size_bytes), 0) as total FROM downloaded_stories'
  );

  return {
    count: result?.count || 0,
    bytes: result?.total || 0,
  };
}

// ═══════════════════════════════════════════════════════════════════
// EXPIRY & REFRESH
// ═══════════════════════════════════════════════════════════════════

/**
 * Clean up expired stories
 */
export async function cleanupExpiredStories(): Promise<number> {
  const database = await ensureDb();
  const now = Date.now();

  const result = await database.runAsync(
    'DELETE FROM downloaded_stories WHERE expires_at < ?',
    [now]
  );

  const deleted = result.changes;
  if (deleted > 0) {
    console.log('[DownloadManager] Cleaned up', deleted, 'expired stories');
  }

  return deleted;
}

/**
 * Refresh expiry on server ping (call this when app connects to server)
 */
export async function refreshAllExpiry(): Promise<void> {
  const database = await ensureDb();
  const now = Date.now();
  const newExpiry = now + EXPIRY_MS;

  await database.runAsync(
    'UPDATE downloaded_stories SET expires_at = ?',
    [newExpiry]
  );

  console.log('[DownloadManager] All expiry dates refreshed to', new Date(newExpiry).toISOString());
}

/**
 * Refresh expiry for a specific story
 */
export async function refreshStoryExpiry(storyId: string): Promise<void> {
  const database = await ensureDb();
  const newExpiry = Date.now() + EXPIRY_MS;

  await database.runAsync(
    'UPDATE downloaded_stories SET expires_at = ? WHERE id = ?',
    [newExpiry, storyId]
  );
}

// ═══════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════

/**
 * Convert database row to DownloadedStory
 */
function rowToStory(row: any): DownloadedStory {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    author: row.author,
    description: row.description,
    topic: row.topic,
    hskLevel: row.hsk_level,
    difficulty: row.difficulty,
    estimatedMinutes: row.estimated_minutes,
    accessTier: row.access_tier,
    sentences: JSON.parse(row.sentences || '[]'),
    vocabulary: JSON.parse(row.vocabulary || '[]'),
    practiceBlocks: JSON.parse(row.practice_blocks || '[]'),
    questions: JSON.parse(row.questions || '[]'),
    downloadedAt: row.downloaded_at,
    bundleVersion: row.bundle_version,
    localDownloadedAt: row.downloaded_at,
    lastAccessedAt: row.last_accessed_at,
    expiresAt: row.expires_at,
    sizeBytes: row.size_bytes,
  };
}

/**
 * Estimate storage size of a story bundle
 */
function estimateSize(bundle: StoryBundle): number {
  // Rough estimate: JSON string length * 2 (UTF-16) + overhead
  const jsonSize = JSON.stringify(bundle).length * 2;
  return Math.ceil(jsonSize * 1.2); // 20% overhead
}

