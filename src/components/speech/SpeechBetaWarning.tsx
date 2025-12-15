import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import { FlaskConical, Mic } from 'lucide-react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';

interface SpeechBetaWarningProps {
  isVisible: boolean;
  onContinue: () => void;
}

export function SpeechBetaWarning({ isVisible, onContinue }: SpeechBetaWarningProps) {
  if (!isVisible) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1000 }]}>
      <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.centered}>
        <View style={styles.dialog}>
          {/* Header Gradient */}
          <LinearGradient
            colors={['#EDE9FE', '#DDD6FE']} // Violet 100 -> 200
            style={styles.headerGradient}
          >
            <View style={styles.iconCircle}>
              <FlaskConical size={32} color="#7C3AED" />
            </View>
          </LinearGradient>

          <View style={styles.content}>
            <Text style={styles.title}>Speech Practice</Text>
            <Text style={styles.betaBadge}>BETA</Text>
            
            <Text style={styles.message}>
              This feature is in early testing. Here's what to expect:
            </Text>
            
            <View style={styles.bulletList}>
              <View style={styles.bulletItem}>
                <View style={styles.bullet} />
                <Text style={styles.bulletText}>Accuracy may vary</Text>
              </View>
              <View style={styles.bulletItem}>
                <View style={styles.bullet} />
                <Text style={styles.bulletText}>Works best in quiet environments</Text>
              </View>
              <View style={styles.bulletItem}>
                <View style={styles.bullet} />
                <Text style={styles.bulletText}>We're improving based on feedback!</Text>
              </View>
            </View>
            
            <TouchableOpacity 
              style={styles.continueBtn} 
              onPress={onContinue}
              activeOpacity={0.8}
            >
              <Mic size={20} color="white" />
              <Text style={styles.continueText}>Got it, let's try!</Text>
            </TouchableOpacity>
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
    ...shadows.lg,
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
    backgroundColor: '#F5F3FF', // Violet 50
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'white',
    ...shadows.sm,
  },
  content: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  betaBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#7C3AED',
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  message: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.md,
  },
  bulletList: {
    alignSelf: 'stretch',
    marginBottom: spacing.xl,
  },
  bulletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#7C3AED',
    marginRight: spacing.sm,
  },
  bulletText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.full,
    backgroundColor: '#7C3AED', // Violet 600
    ...shadows.md,
    width: '100%',
  },
  continueText: {
    fontSize: 16,
    fontWeight: '700',
    color: 'white',
  },
});

