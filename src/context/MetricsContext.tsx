/**
 * Metrics Context Provider
 * Provides progress tracking throughout the app
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  initialize,
  reset,
  isEnabled,
  recordPractice,
  recordStrengthEvent,
  recordStrengthEvents,
  getMetric,
  getQueue,
  getDueCount,
  updatePosition,
  getPosition,
  syncMetas,
  getBuckets,
  getAverageMetric,
  getWeakestWords,
  getVocabDistribution,
  configureSync,
  startNetworkMonitoring,
  startPeriodicSync,
  stopPeriodicSync,
  syncOnEvent,
  getSyncStatus,
  type RecordInput,
  type MetaInput,
  type QueueItem,
  type BucketCounts,
  type StrengthEvent,
} from '../services/metrics';
import { AppState, AppStateStatus } from 'react-native';

// ═══════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════

const META_SYNC_KEY = 'metrics_last_meta_sync';
const META_SYNC_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface MetricsContextValue {
  // State
  isReady: boolean;
  isEnabled: boolean;
  dueCount: number;
  buckets: BucketCounts;
  averageMetric: number;
  
  // User position (from Smart Layer)
  currentLevel: number;
  currentLessonIndex: number;
  
  // Actions (legacy)
  record: (input: RecordInput) => Promise<void>;
  getStrength: (targetId: string) => number;
  getStudyQueue: (max?: number) => Promise<QueueItem[]>;
  setPosition: (level: number, lessonIndex: number) => Promise<void>;
  loadMetas: (metas: MetaInput[]) => Promise<void>;
  
  // Actions (new unified API)
  recordEvent: (event: StrengthEvent) => Promise<void>;
  recordEvents: (events: StrengthEvent[]) => Promise<void>;
  getWeakWords: (limit?: number, minStrength?: number) => string[];
  getDistribution: () => { critical: string[]; weak: string[]; stable: string[]; strong: string[] };
  
  // Lifecycle
  onLessonComplete: () => Promise<void>;
  refreshStats: () => Promise<void>;
  logout: () => Promise<void>;
}

const MetricsContext = createContext<MetricsContextValue | null>(null);

// ═══════════════════════════════════════════════════════════════════════════
// PROVIDER
// ═══════════════════════════════════════════════════════════════════════════

interface MetricsProviderProps {
  /** User ID - if missing, Smart Layer is disabled */
  userId?: string;
  /** API base URL for sync */
  apiBaseUrl?: string;
  /** Auth token for API calls */
  authToken?: string;
  /** Kill switch - set to false to disable Smart Layer */
  enabled?: boolean;
  /** Enable debug logging */
  debug?: boolean;
  /** Callback to fetch metadata (vocabulary with hskLevel, lessonIndex) */
  fetchMetas?: () => Promise<MetaInput[]>;
  children: ReactNode;
}

export function MetricsProvider({ 
  userId, 
  apiBaseUrl, 
  authToken,
  enabled = true,
  debug = false,
  fetchMetas,
  children 
}: MetricsProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [dueCount, setDueCount] = useState(0);
  const [buckets, setBuckets] = useState<BucketCounts>({ fresh: 0, stable: 0, weak: 0, critical: 0 });
  const [averageMetric, setAverageMetric] = useState(0);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  
  const initRef = useRef(false);
  const prevUserIdRef = useRef<string | undefined>();

  // Initialize on mount or when userId changes
  useEffect(() => {
    let networkUnsubscribe: (() => void) | null = null;
    let mounted = true;
    
    async function init() {
      // Skip if no userId or not enabled
      if (!userId || !enabled) {
        if (debug) console.log('[SmartLayer] Skipping init - no userId or disabled');
        setIsReady(true);
        return;
      }
      
      // Reset if userId changed
      if (prevUserIdRef.current && prevUserIdRef.current !== userId) {
        if (debug) console.log('[SmartLayer] User changed, resetting');
        await reset();
      }
      prevUserIdRef.current = userId;
      
      try {
        // Configure sync if we have API details
        if (apiBaseUrl && authToken) {
          configureSync(apiBaseUrl, authToken);
        }
        
        // Initialize engine
        await initialize(userId, { enabled, debug });
        
        // Sync metadata if needed
        await syncMetadataIfNeeded();
        
        // Start network monitoring
        networkUnsubscribe = startNetworkMonitoring();
        
        // Start periodic sync
        startPeriodicSync();
        
        // Load initial stats
        if (mounted) {
          await refreshStatsInternal();
          setIsReady(true);
        }
        
        if (debug) console.log('[SmartLayer] Init complete');
      } catch (err) {
        console.error('[SmartLayer] Init error:', err);
        if (mounted) setIsReady(true); // Don't block app
      }
    }
    
    init();
    
    return () => {
      mounted = false;
      stopPeriodicSync();
      if (networkUnsubscribe) networkUnsubscribe();
    };
  }, [userId, apiBaseUrl, authToken, enabled, debug]);

  // Sync metadata with lastSyncAt check
  const syncMetadataIfNeeded = async () => {
    if (!fetchMetas) return;
    
    try {
      const lastSyncStr = await AsyncStorage.getItem(META_SYNC_KEY);
      const lastSync = lastSyncStr ? parseInt(lastSyncStr, 10) : 0;
      const now = Date.now();
      
      // Only sync if > 24 hours since last sync
      if (now - lastSync < META_SYNC_INTERVAL) {
        if (debug) console.log('[SmartLayer] Metadata sync skipped - recent');
        return;
      }
      
      if (debug) console.log('[SmartLayer] Fetching metadata...');
      const metas = await fetchMetas();
      await syncMetas(metas);
      await AsyncStorage.setItem(META_SYNC_KEY, now.toString());
      if (debug) console.log('[SmartLayer] Metadata synced:', metas.length);
    } catch (err) {
      // Don't block on metadata fetch failure
      console.error('[SmartLayer] Metadata sync error:', err);
    }
  };

  // Handle app state changes
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        startPeriodicSync();
      } else if (state === 'background') {
        stopPeriodicSync();
      }
    });
    
    return () => subscription.remove();
  }, []);

  // Internal refresh
  const refreshStatsInternal = async () => {
    const [due, b] = await Promise.all([
      getDueCount(),
      Promise.resolve(getBuckets()),
    ]);
    setDueCount(due);
    setBuckets(b);
    setAverageMetric(getAverageMetric());
    
    // Update position from Smart Layer
    const pos = getPosition();
    if (pos) {
      setCurrentLevel(pos.level);
      setCurrentLessonIndex(pos.lessonIndex);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════════════════

  const record = useCallback(async (input: RecordInput) => {
    await recordPractice(input);
    await refreshStatsInternal();
  }, []);

  const getStrength = useCallback((targetId: string): number => {
    return getMetric(targetId);
  }, []);

  const getStudyQueue = useCallback(async (max: number = 20): Promise<QueueItem[]> => {
    return getQueue(max);
  }, []);

  const setPosition = useCallback(async (level: number, lessonIndex: number) => {
    await updatePosition(level, lessonIndex);
    setCurrentLevel(level);
    setCurrentLessonIndex(lessonIndex);
  }, []);

  const loadMetas = useCallback(async (metas: MetaInput[]) => {
    await syncMetas(metas);
  }, []);

  // New unified API
  const recordEvent = useCallback(async (event: StrengthEvent) => {
    await recordStrengthEvent(event);
    await refreshStatsInternal();
  }, []);

  const recordEvents = useCallback(async (events: StrengthEvent[]) => {
    await recordStrengthEvents(events);
    await refreshStatsInternal();
  }, []);

  const getWeakWords = useCallback((limit: number = 10, minStrength: number = 50): string[] => {
    return getWeakestWords(limit, minStrength);
  }, []);

  const getDistribution = useCallback(() => {
    return getVocabDistribution();
  }, []);

  const onLessonComplete = useCallback(async () => {
    await syncOnEvent();
    await refreshStatsInternal();
  }, []);

  const refreshStats = useCallback(async () => {
    await refreshStatsInternal();
  }, []);

  const logout = useCallback(async () => {
    if (debug) console.log('[SmartLayer] Logout - resetting');
    stopPeriodicSync();
    await reset();
    setDueCount(0);
    setBuckets({ fresh: 0, stable: 0, weak: 0, critical: 0 });
    setAverageMetric(0);
    setIsReady(false);
  }, [debug]);

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════

  const value: MetricsContextValue = {
    isReady,
    isEnabled: enabled && !!userId,
    dueCount,
    buckets,
    averageMetric,
    currentLevel,
    currentLessonIndex,
    record,
    getStrength,
    getStudyQueue,
    setPosition,
    loadMetas,
    recordEvent,
    recordEvents,
    getWeakWords,
    getDistribution,
    onLessonComplete,
    refreshStats,
    logout,
  };

  return (
    <MetricsContext.Provider value={value}>
      {children}
    </MetricsContext.Provider>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// HOOK
// ═══════════════════════════════════════════════════════════════════════════

export function useMetrics(): MetricsContextValue {
  const context = useContext(MetricsContext);
  
  if (!context) {
    // Return safe fallback during init
    return {
      isReady: false,
      isEnabled: false,
      dueCount: 0,
      buckets: { fresh: 0, stable: 0, weak: 0, critical: 0 },
      averageMetric: 0,
      currentLevel: 1,
      currentLessonIndex: 0,
      record: async () => {},
      getStrength: () => 0,
      getStudyQueue: async () => [],
      setPosition: async () => {},
      loadMetas: async () => {},
      recordEvent: async () => {},
      recordEvents: async () => {},
      getWeakWords: () => [],
      getDistribution: () => ({ critical: [], weak: [], stable: [], strong: [] }),
      onLessonComplete: async () => {},
      refreshStats: async () => {},
      logout: async () => {},
    };
  }
  
  return context;
}

