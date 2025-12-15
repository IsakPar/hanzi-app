/**
 * Content Context
 * 
 * Provides content downloading, caching, and vocabulary resolution
 * to the app. Handles HSK level downloads for offline use.
 * 
 * Also provides R2 curriculum fetching for lessons with blocks.
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import {
  initDownloader,
  downloadHskLevel,
  ensureHskLevelDownloaded,
  syncHskLevel,
  checkForUpdates,
  getDownloadedLevels,
  isLevelDownloaded,
  getLessonsByLevel,
  getVocabForLesson,
  getVocabByLevel,
  getCacheStats,
  createWordResolver,
  // R2 curriculum
  fetchLatestRelease,
  fetchCurriculum,
  mapR2LessonToAppLesson,
  setBlockMapperContext,
  type DownloadProgress,
  type DownloadMeta,
  type CachedLesson,
  type CachedVocab,
  type R2Curriculum,
  type R2Unit,
  type R2Lesson,
  type R2Vocab,
} from '../services/content';
import type { PracticeWord } from '../types/practice';
import type { LessonData } from '../types/lesson';

interface ContentContextValue {
  // Initialization
  isReady: boolean;
  
  // Download status
  downloadedLevels: DownloadMeta[];
  isDownloading: boolean;
  downloadProgress: DownloadProgress | null;
  
  // Actions
  downloadLevel: (level: number) => Promise<boolean>;
  ensureLevel: (level: number) => Promise<boolean>;
  syncLevel: (level: number) => Promise<void>;
  
  // Queries
  isLevelAvailable: (level: number) => boolean;
  getLessons: (level: number) => Promise<CachedLesson[]>;
  getVocabForLesson: (level: number, lessonNumber: number) => Promise<CachedVocab[]>;
  getAllVocab: (level: number) => Promise<CachedVocab[]>;
  
  // Resolver for practice queue
  resolveWords: (ids: string[]) => Promise<PracticeWord[]>;
  
  // Stats
  cacheStats: { vocabCount: number; lessonCount: number; levelsDownloaded: number } | null;
  
  // Current lesson tracking (for recommendations)
  currentLessonId: string | null;
  setCurrentLessonId: (lessonId: string | null) => void;
  
  // ═══════════════════════════════════════════════════════════════════
  // R2 CURRICULUM (Lessons with Blocks)
  // ═══════════════════════════════════════════════════════════════════
  
  /** Current curriculum data from R2 */
  curriculum: R2Curriculum | null;
  curriculumVersion: string | null;
  isFetchingCurriculum: boolean;
  
  /** Fetch curriculum from R2 for an HSK level */
  fetchCurriculumForLevel: (level: number) => Promise<boolean>;
  
  /** Get all lessons (from units + ungrouped) */
  getAllCurriculumLessons: () => R2Lesson[];
  
  /** Get a lesson by ID and map it to app format */
  getLessonById: (lessonId: string) => Promise<LessonData | null>;
  
  /** Get lessons organized by units */
  getUnits: () => R2Unit[];
}

const ContentContext = createContext<ContentContextValue | null>(null);

interface ContentProviderProps {
  children: React.ReactNode;
  apiBaseUrl: string;
  authToken?: string;
}

export function ContentProvider({
  children,
  apiBaseUrl,
  authToken,
}: ContentProviderProps) {
  const [isReady, setIsReady] = useState(false);
  const [downloadedLevels, setDownloadedLevels] = useState<DownloadMeta[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [cacheStats, setCacheStats] = useState<ContentContextValue['cacheStats']>(null);

  // R2 Curriculum state
  const [curriculum, setCurriculum] = useState<R2Curriculum | null>(null);
  const [curriculumVersion, setCurriculumVersion] = useState<string | null>(null);
  const [isFetchingCurriculum, setIsFetchingCurriculum] = useState(false);
  
  // Current lesson tracking (for recommendations)
  const [currentLessonId, setCurrentLessonId] = useState<string | null>(null);

  // Initialize downloader on mount and auto-download HSK1
  useEffect(() => {
    initDownloader({ apiBaseUrl, authToken });
    
    async function initAndDownload() {
      await loadDownloadedLevels();
      
      // Auto-download HSK1 if not already downloaded
      const hsk1Downloaded = await isLevelDownloaded(1);
      if (!hsk1Downloaded) {
        console.log('[ContentContext] HSK1 not downloaded, starting auto-download...');
        // Don't await - let it download in background
        downloadHskLevel(1, (progress) => {
          console.log('[ContentContext] HSK1 download:', progress.message);
        }).then(result => {
          if (result.success) {
            console.log('[ContentContext] HSK1 auto-download complete');
            loadDownloadedLevels(); // Refresh state
          } else {
            console.error('[ContentContext] HSK1 auto-download failed:', result.error);
          }
        });
      }
    }
    
    initAndDownload();
  }, [apiBaseUrl, authToken]);

  const loadDownloadedLevels = useCallback(async () => {
    try {
      const levels = await getDownloadedLevels();
      setDownloadedLevels(levels);
      
      const stats = await getCacheStats();
      setCacheStats(stats);
      
      setIsReady(true);
    } catch (err) {
      console.error('[ContentContext] Failed to load levels:', err);
      setIsReady(true);  // Still ready, just empty
    }
  }, []);

  const downloadLevel = useCallback(async (level: number): Promise<boolean> => {
    if (isDownloading) return false;
    
    setIsDownloading(true);
    setDownloadProgress({ phase: 'fetching', progress: 0, message: 'Starting download...' });

    try {
      const result = await downloadHskLevel(level, setDownloadProgress);
      
      if (result.success) {
        await loadDownloadedLevels();
      }
      
      return result.success;
    } finally {
      setIsDownloading(false);
      setDownloadProgress(null);
    }
  }, [isDownloading, loadDownloadedLevels]);

  const ensureLevel = useCallback(async (level: number): Promise<boolean> => {
    const alreadyDownloaded = downloadedLevels.some(l => l.hskLevel === level);
    if (alreadyDownloaded) return true;

    return downloadLevel(level);
  }, [downloadedLevels, downloadLevel]);

  const syncLevel = useCallback(async (level: number): Promise<void> => {
    if (isDownloading) return;

    try {
      const result = await syncHskLevel(level, setDownloadProgress);
      
      if (result.success && result.action !== 'up-to-date') {
        await loadDownloadedLevels();
      }
    } catch (err) {
      console.error('[ContentContext] Sync failed:', err);
    }
  }, [isDownloading, loadDownloadedLevels]);

  const isLevelAvailable = useCallback((level: number): boolean => {
    return downloadedLevels.some(l => l.hskLevel === level);
  }, [downloadedLevels]);

  const getLessons = useCallback(async (level: number): Promise<CachedLesson[]> => {
    return getLessonsByLevel(level);
  }, []);

  const getVocabForLessonFn = useCallback(async (level: number, lessonNumber: number): Promise<CachedVocab[]> => {
    return getVocabForLesson(level, lessonNumber);
  }, []);

  const getAllVocab = useCallback(async (level: number): Promise<CachedVocab[]> => {
    return getVocabByLevel(level);
  }, []);

  // Create resolver once
  const resolveWords = useMemo(() => createWordResolver(true), []);

  // ═══════════════════════════════════════════════════════════════════
  // R2 CURRICULUM FUNCTIONS
  // ═══════════════════════════════════════════════════════════════════

  /**
   * Fetch curriculum from R2 for an HSK level
   */
  const fetchCurriculumForLevel = useCallback(async (level: number): Promise<boolean> => {
    if (isFetchingCurriculum) return false;
    
    setIsFetchingCurriculum(true);
    
    try {
      console.log('[ContentContext] Fetching curriculum for HSK', level);
      const data = await fetchCurriculum(level);
      
      // Build vocab lookup map for audio URL resolution
      const vocabByHanzi = new Map<string, R2Vocab>();
      for (const vocab of data.vocabulary) {
        vocabByHanzi.set(vocab.hanzi, vocab);
      }
      
      // Set context for block mapper (needed for audio URL resolution)
      setBlockMapperContext({
        hskLevel: level,
        version: data.version,
        vocabByHanzi,
      });
      
      setCurriculum(data);
      setCurriculumVersion(data.version);
      
      console.log('[ContentContext] Curriculum loaded:', {
        version: data.version,
        units: data.units.length,
        ungroupedLessons: data.ungroupedLessons.length,
        totalLessons: data.stats.lessonCount,
        vocabulary: data.stats.vocabCount,
        vocabWithAudio: data.vocabulary.filter(v => v.audioFile).length,
      });
      
      return true;
    } catch (err) {
      console.error('[ContentContext] Failed to fetch curriculum:', err);
      return false;
    } finally {
      setIsFetchingCurriculum(false);
    }
  }, [isFetchingCurriculum]);

  /**
   * Get all lessons from curriculum (units + ungrouped)
   */
  const getAllCurriculumLessons = useCallback((): R2Lesson[] => {
    if (!curriculum) return [];
    
    const unitLessons = curriculum.units.flatMap(u => u.lessons);
    const allLessons = [...unitLessons, ...curriculum.ungroupedLessons];
    
    // Sort by lesson number
    return allLessons.sort((a, b) => a.lessonNumber - b.lessonNumber);
  }, [curriculum]);

  /**
   * Get a lesson by ID and map it to app format
   */
  const getLessonById = useCallback(async (lessonId: string): Promise<LessonData | null> => {
    if (!curriculum) {
      console.warn('[ContentContext] No curriculum loaded, cannot get lesson');
      return null;
    }
    
    // Find lesson in units
    for (const unit of curriculum.units) {
      const lesson = unit.lessons.find(l => l.id === lessonId);
      if (lesson) {
        return mapR2LessonToAppLesson(lesson);
      }
    }
    
    // Check ungrouped lessons
    const ungrouped = curriculum.ungroupedLessons.find(l => l.id === lessonId);
    if (ungrouped) {
      return mapR2LessonToAppLesson(ungrouped);
    }
    
    console.warn('[ContentContext] Lesson not found:', lessonId);
    return null;
  }, [curriculum]);

  /**
   * Get units (for displaying lesson list by unit)
   */
  const getUnits = useCallback((): R2Unit[] => {
    if (!curriculum) return [];
    return curriculum.units;
  }, [curriculum]);

  const value: ContentContextValue = {
    isReady,
    downloadedLevels,
    isDownloading,
    downloadProgress,
    downloadLevel,
    ensureLevel,
    syncLevel,
    isLevelAvailable,
    getLessons,
    getVocabForLesson: getVocabForLessonFn,
    getAllVocab,
    resolveWords,
    cacheStats,
    // Current lesson tracking
    currentLessonId,
    setCurrentLessonId,
    // R2 Curriculum
    curriculum,
    curriculumVersion,
    isFetchingCurriculum,
    fetchCurriculumForLevel,
    getAllCurriculumLessons,
    getLessonById,
    getUnits,
  };

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  );
}

export function useContent(): ContentContextValue {
  const context = useContext(ContentContext);
  if (!context) {
    throw new Error('useContent must be used within a ContentProvider');
  }
  return context;
}

