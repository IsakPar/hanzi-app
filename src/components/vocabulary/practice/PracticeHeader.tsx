import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { X, Settings } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface PracticeHeaderProps {
  progress: number; // 0-100
  onClose: () => void;
  onSettings: () => void;
}

export function PracticeHeader({ progress, onClose, onSettings }: PracticeHeaderProps) {
  return (
    <View style={styles.header}>
      <TouchableOpacity 
        onPress={onClose} 
        style={styles.iconBtn}
        activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <X size={24} color={colors.textSecondary} />
      </TouchableOpacity>
      
      <View style={styles.progressTrack}>
        <LinearGradient
          colors={['#6366F1', '#818CF8']} // Indigo Gradient
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.progressFill, { width: `${progress}%` }]}
        />
      </View>

      <TouchableOpacity onPress={onSettings} style={styles.iconBtn}>
        <Settings size={24} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: 50, // Reduced from 60 to move it up slightly
    paddingBottom: spacing.sm,
  },
  iconBtn: {
    padding: 8,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.full,
    ...shadows.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  progressTrack: {
    flex: 1,
    height: 10, // Slightly thicker
    backgroundColor: '#E2E8F0', // Slate 200
    borderRadius: 5,
    marginHorizontal: spacing.lg,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
});
