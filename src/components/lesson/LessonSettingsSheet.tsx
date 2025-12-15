/**
 * LessonSettingsSheet
 * 
 * Bottom sheet modal for lesson preferences:
 * - Sound effects toggle
 * - Haptic feedback toggle
 * - Show pinyin toggle
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Pressable } from 'react-native';
import { Volume2, VolumeX, Vibrate, Eye, EyeOff, X } from 'lucide-react-native';
import { useLessonSettings } from '../../context/LessonSettingsContext';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, withTiming, Easing } from 'react-native-reanimated';

interface LessonSettingsSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function LessonSettingsSheet({ visible, onClose }: LessonSettingsSheetProps) {
  const {
    soundEnabled,
    hapticEnabled,
    showPinyin,
    toggleSound,
    toggleHaptic,
    togglePinyin,
  } = useLessonSettings();

  if (!visible) return null;

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      {/* Backdrop */}
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View 
          entering={FadeIn.duration(200)} 
          exiting={FadeOut.duration(200)}
          style={StyleSheet.absoluteFill}
        />
      </Pressable>

      {/* Sheet - simple quick slide */}
      <Animated.View 
        entering={SlideInDown.duration(200).easing(Easing.out(Easing.cubic))}
        exiting={SlideOutDown.duration(150)}
        style={styles.sheet}
      >
        {/* Handle */}
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Lesson Settings</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <X size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Settings */}
        <View style={styles.settingsList}>
          {/* Sound Toggle */}
          <TouchableOpacity 
            style={styles.settingRow} 
            onPress={toggleSound}
            activeOpacity={0.7}
          >
            <View style={styles.settingInfo}>
              {soundEnabled ? (
                <Volume2 size={22} color={colors.success} />
              ) : (
                <VolumeX size={22} color={colors.textTertiary} />
              )}
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Sound Effects</Text>
                <Text style={styles.settingDescription}>
                  Play sounds for correct/wrong answers
                </Text>
              </View>
            </View>
            <ToggleSwitch enabled={soundEnabled} />
          </TouchableOpacity>

          {/* Haptic Toggle */}
          <TouchableOpacity 
            style={styles.settingRow} 
            onPress={toggleHaptic}
            activeOpacity={0.7}
          >
            <View style={styles.settingInfo}>
              <Vibrate size={22} color={hapticEnabled ? colors.success : colors.textTertiary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Haptic Feedback</Text>
                <Text style={styles.settingDescription}>
                  Vibration on correct/wrong answers
                </Text>
              </View>
            </View>
            <ToggleSwitch enabled={hapticEnabled} />
          </TouchableOpacity>

          {/* Pinyin Toggle */}
          <TouchableOpacity 
            style={styles.settingRow} 
            onPress={togglePinyin}
            activeOpacity={0.7}
          >
            <View style={styles.settingInfo}>
              {showPinyin ? (
                <Eye size={22} color={colors.success} />
              ) : (
                <EyeOff size={22} color={colors.textTertiary} />
              )}
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Show Pinyin</Text>
                <Text style={styles.settingDescription}>
                  Display pinyin pronunciation hints
                </Text>
              </View>
            </View>
            <ToggleSwitch enabled={showPinyin} />
          </TouchableOpacity>
        </View>

        {/* Spacer for safe area */}
        <View style={{ height: 20 }} />
      </Animated.View>
    </Modal>
  );
}

// Simple toggle switch component
function ToggleSwitch({ enabled }: { enabled: boolean }) {
  return (
    <View style={[
      styles.toggle,
      enabled ? styles.toggleOn : styles.toggleOff,
    ]}>
      <View style={[
        styles.toggleKnob,
        enabled ? styles.toggleKnobOn : styles.toggleKnobOff,
      ]} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'white',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    ...shadows.lg,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  closeButton: {
    padding: spacing.xs,
  },
  settingsList: {
    gap: spacing.xs,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surfaceHighlight,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  settingText: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  settingDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  toggle: {
    width: 50,
    height: 30,
    borderRadius: 15,
    padding: 2,
    justifyContent: 'center',
  },
  toggleOn: {
    backgroundColor: colors.success,
  },
  toggleOff: {
    backgroundColor: colors.border,
  },
  toggleKnob: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'white',
    ...shadows.sm,
  },
  toggleKnobOn: {
    alignSelf: 'flex-end',
  },
  toggleKnobOff: {
    alignSelf: 'flex-start',
  },
});

