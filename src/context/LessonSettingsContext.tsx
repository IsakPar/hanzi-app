/**
 * LessonSettingsContext
 * 
 * Manages user preferences for lessons:
 * - Sound effects (correct/wrong chimes)
 * - Haptic feedback
 * - Show/hide pinyin
 * 
 * Persisted to AsyncStorage so preferences survive app restarts.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@lesson_settings';

interface LessonSettings {
  soundEnabled: boolean;
  hapticEnabled: boolean;
  showPinyin: boolean;
}

interface LessonSettingsContextValue extends LessonSettings {
  setSoundEnabled: (enabled: boolean) => void;
  setHapticEnabled: (enabled: boolean) => void;
  setShowPinyin: (show: boolean) => void;
  toggleSound: () => void;
  toggleHaptic: () => void;
  togglePinyin: () => void;
  isLoaded: boolean;
}

const defaultSettings: LessonSettings = {
  soundEnabled: true,
  hapticEnabled: true,
  showPinyin: true,
};

const LessonSettingsContext = createContext<LessonSettingsContextValue | null>(null);

export function LessonSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<LessonSettings>(defaultSettings);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load settings from storage on mount
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        setSettings({ ...defaultSettings, ...parsed });
      }
    } catch (err) {
      console.warn('[LessonSettings] Failed to load:', err);
    } finally {
      setIsLoaded(true);
    }
  };

  const saveSettings = useCallback(async (newSettings: LessonSettings) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newSettings));
    } catch (err) {
      console.warn('[LessonSettings] Failed to save:', err);
    }
  }, []);

  const updateSetting = useCallback(<K extends keyof LessonSettings>(
    key: K,
    value: LessonSettings[K]
  ) => {
    setSettings(prev => {
      const updated = { ...prev, [key]: value };
      saveSettings(updated);
      return updated;
    });
  }, [saveSettings]);

  const value: LessonSettingsContextValue = {
    ...settings,
    isLoaded,
    setSoundEnabled: (enabled) => updateSetting('soundEnabled', enabled),
    setHapticEnabled: (enabled) => updateSetting('hapticEnabled', enabled),
    setShowPinyin: (show) => updateSetting('showPinyin', show),
    toggleSound: () => updateSetting('soundEnabled', !settings.soundEnabled),
    toggleHaptic: () => updateSetting('hapticEnabled', !settings.hapticEnabled),
    togglePinyin: () => updateSetting('showPinyin', !settings.showPinyin),
  };

  return (
    <LessonSettingsContext.Provider value={value}>
      {children}
    </LessonSettingsContext.Provider>
  );
}

export function useLessonSettings() {
  const context = useContext(LessonSettingsContext);
  if (!context) {
    throw new Error('useLessonSettings must be used within LessonSettingsProvider');
  }
  return context;
}

