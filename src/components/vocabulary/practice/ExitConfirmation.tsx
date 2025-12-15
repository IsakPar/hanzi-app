import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows, typography } from '../../../theme';
import { AlertTriangle, ArrowLeft } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

interface ExitConfirmationProps {
  isVisible: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ExitConfirmation({ isVisible, onConfirm, onCancel }: ExitConfirmationProps) {
  if (!isVisible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1000 }]}>
      <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.centered}>
        <View style={styles.dialog}>
          {/* Header Gradient */}
          <LinearGradient
            colors={['#FFF7ED', '#FFEDD5']} // Amber 50 -> 100
            style={styles.headerGradient}
          >
            <View style={styles.iconCircle}>
              <AlertTriangle size={32} color="#D97706" />
            </View>
          </LinearGradient>

          <View style={styles.content}>
            <Text style={styles.title}>End Session?</Text>
            <Text style={styles.message}>
              You're making great progress! If you leave now, your current streak for this session will be lost.
            </Text>
            
            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} activeOpacity={0.8}>
                <Text style={styles.cancelText}>Keep Learning</Text>
              </TouchableOpacity>
              
              <TouchableOpacity style={styles.confirmBtn} onPress={onConfirm} activeOpacity={0.8}>
                <Text style={styles.confirmText}>Quit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    width: '100%',
    maxWidth: 340,
    ...shadows.xl, // Deeper shadow
    overflow: 'hidden',
  },
  headerGradient: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF3C7', // Amber 100
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFFBEB', // Amber 50
    ...shadows.sm,
  },
  content: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  message: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    ...shadows.md,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
  confirmBtn: {
    flex: 0.6,
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: borderRadius.full,
    backgroundColor: '#FEE2E2', // Red 50
    borderWidth: 1,
    borderColor: '#FECACA', // Red 200
  },
  confirmText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626', // Red 600
  },
});
