/**
 * Progress Metrics Engine - Sync Manager
 * Handles cloud synchronization with batching and retry
 */

import NetInfo from '@react-native-community/netinfo';
import { TrackingRecord, K } from './types';
import * as Engine from './engine';

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const SYNC_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const BATCH_SIZE = 100;
const MAX_RETRIES = 3;

type SyncStatus = 'idle' | 'syncing' | 'error';

let syncStatus: SyncStatus = 'idle';
let lastSyncAttempt: number = 0;
let syncIntervalId: NodeJS.Timeout | null = null;
let isOnline: boolean = true;

// API endpoint (to be configured)
let apiBaseUrl: string = '';
let authToken: string = '';

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

export function configure(baseUrl: string, token: string): void {
  apiBaseUrl = baseUrl;
  authToken = token;
}

// ═══════════════════════════════════════════════════════════════════════════
// NETWORK STATE
// ═══════════════════════════════════════════════════════════════════════════

export function startNetworkMonitoring(): () => void {
  const unsubscribe = NetInfo.addEventListener(state => {
    const wasOffline = !isOnline;
    isOnline = state.isConnected ?? false;
    
    // Trigger sync when coming back online
    if (wasOffline && isOnline) {
      syncNow();
    }
  });
  
  return unsubscribe;
}

// ═══════════════════════════════════════════════════════════════════════════
// SYNC TRIGGERS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Start periodic sync (call on app start)
 */
export function startPeriodicSync(): void {
  if (syncIntervalId) return;
  
  syncIntervalId = setInterval(() => {
    syncNow();
  }, SYNC_INTERVAL_MS);
}

/**
 * Stop periodic sync (call on app background)
 */
export function stopPeriodicSync(): void {
  if (syncIntervalId) {
    clearInterval(syncIntervalId);
    syncIntervalId = null;
  }
}

/**
 * Trigger immediate sync
 */
export async function syncNow(): Promise<boolean> {
  if (!isOnline) return false;
  if (syncStatus === 'syncing') return false;
  if (!apiBaseUrl || !authToken) return false;
  
  return performSync();
}

/**
 * Sync on critical events (lesson complete, etc)
 */
export async function syncOnEvent(): Promise<void> {
  // Don't block, just trigger
  syncNow().catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════
// SYNC IMPLEMENTATION
// ═══════════════════════════════════════════════════════════════════════════

async function performSync(): Promise<boolean> {
  syncStatus = 'syncing';
  lastSyncAttempt = Date.now();
  
  try {
    const pending = await Engine.getPendingRecords();
    
    if (pending.length === 0) {
      syncStatus = 'idle';
      return true;
    }
    
    // Upload in batches
    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      const batch = pending.slice(i, i + BATCH_SIZE);
      const success = await uploadBatch(batch);
      
      if (success) {
        await Engine.markSynced(batch.map(r => r.id));
      } else {
        syncStatus = 'error';
        return false;
      }
    }
    
    // Prune after successful sync
    await Engine.prune();
    
    syncStatus = 'idle';
    return true;
  } catch (err) {
    console.error('[Sync] Error:', err);
    syncStatus = 'error';
    return false;
  }
}

async function uploadBatch(records: TrackingRecord[]): Promise<boolean> {
  let attempts = 0;
  
  while (attempts < MAX_RETRIES) {
    try {
      const response = await fetch(`${apiBaseUrl}/analytics/events/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          events: records.map(r => ({
            id: r.id,
            userId: r.uid,
            atomId: r.tid,
            atomType: r.tt === 0 ? 'word' : 'grammar',
            mode: getModeString(r.m),
            correct: r.r,
            responseMs: r.d,
            timestamp: r.ts,
            weight: r.w,
          })),
        }),
      });
      
      if (response.ok) {
        return true;
      }
      
      // If 4xx error, don't retry
      if (response.status >= 400 && response.status < 500) {
        console.error('[Sync] Client error:', response.status);
        return false;
      }
      
      attempts++;
    } catch (err) {
      attempts++;
      if (attempts < MAX_RETRIES) {
        // Exponential backoff
        await sleep(1000 * Math.pow(2, attempts));
      }
    }
  }
  
  return false;
}

function getModeString(m: number): string {
  if (m & 1) return 'flashcard';
  if (m & 2) return 'mcq';
  if (m & 4) return 'typing';
  if (m & 8) return 'lesson';
  if (m & 16) return 'tutor';
  if (m & 32) return 'story';
  return 'flashcard';
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ═══════════════════════════════════════════════════════════════════════════
// DOWNLOAD (for new device)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Download records from cloud (for new device login)
 */
export async function downloadRecords(userId: string, days: number = 90): Promise<number> {
  if (!apiBaseUrl || !authToken) {
    throw new Error('Sync not configured');
  }
  
  try {
    const response = await fetch(
      `${apiBaseUrl}/analytics/events?userId=${userId}&days=${days}`,
      {
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      }
    );
    
    if (!response.ok) {
      throw new Error(`Download failed: ${response.status}`);
    }
    
    const data = await response.json();
    const events = data.events || [];
    
    // Convert to internal format
    const records: TrackingRecord[] = events.map((e: any) => ({
      id: e.id,
      uid: e.userId,
      tid: e.atomId,
      tt: e.atomType === 'word' ? 0 : 1,
      m: getModeFlag(e.mode),
      r: e.correct,
      d: e.responseMs,
      ts: e.timestamp,
      w: e.weight ?? 1.0,
      s: true, // Already synced
    }));
    
    // Import and rebuild
    await Engine.importRecords(records);
    await Engine.rebuildSchedules();
    
    return records.length;
  } catch (err) {
    console.error('[Sync] Download error:', err);
    throw err;
  }
}

function getModeFlag(mode: string): number {
  switch (mode) {
    case 'flashcard': return 1;
    case 'mcq': return 2;
    case 'typing': return 4;
    case 'lesson': return 8;
    case 'tutor': return 16;
    case 'story': return 32;
    default: return 1;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// STATUS
// ═══════════════════════════════════════════════════════════════════════════

export function getSyncStatus(): {
  status: SyncStatus;
  lastAttempt: number;
  isOnline: boolean;
} {
  return {
    status: syncStatus,
    lastAttempt: lastSyncAttempt,
    isOnline,
  };
}

