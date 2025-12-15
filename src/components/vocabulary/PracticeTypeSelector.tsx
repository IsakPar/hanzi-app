import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions, Modal, Pressable } from 'react-native';
import { colors, borderRadius, shadows, spacing, typography } from '../../theme';
import { Copy, CheckSquare, Keyboard, X, PlayCircle } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';

const { width } = Dimensions.get('window');

export type PracticeType = 'flashcards' | 'quiz' | 'typing';

interface PracticeTypeSelectorProps {
  onSelect: (type: PracticeType) => void;
  onCancel: () => void;
}

const TYPES: { id: PracticeType; label: string; desc: string; icon: any; gradient: [string, string]; color: string }[] = [
  {
    id: 'flashcards',
    label: 'Flashcards',
    desc: 'Flip cards to test your recall.',
    icon: <Copy size={32} color="#4F46E5" />,
    gradient: ['#EEF2FF', '#C7D2FE'], // Indigo
    color: '#4F46E5',
  },
  {
    id: 'quiz',
    label: 'Multiple Choice',
    desc: 'Fast-paced recognition drill.',
    icon: <CheckSquare size={32} color="#059669" />,
    gradient: ['#ECFDF5', '#A7F3D0'], // Emerald
    color: '#059669',
  },
  {
    id: 'typing',
    label: 'Typing',
    desc: 'Master pinyin input mechanics.',
    icon: <Keyboard size={32} color="#D97706" />,
    gradient: ['#FFFBEB', '#FDE68A'], // Amber
    color: '#D97706',
  },
];

export function PracticeTypeSelector({ onSelect, onCancel }: PracticeTypeSelectorProps) {
  return (
    <Modal
      transparent={true}
      visible={true}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.container}>
        {/* Blur Backdrop */}
        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
        
        {/* Dismiss Touch Area */}
        <Pressable style={styles.backdrop} onPress={onCancel} />

        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Start Practice</Text>
              <Text style={styles.subtitle}>Select your mode</Text>
            </View>
            <TouchableOpacity onPress={onCancel} style={styles.closeBtn}>
              <X size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Selection Cards */}
          <View style={styles.grid}>
            {TYPES.map((type) => (
              <TouchableOpacity 
                key={type.id} 
                activeOpacity={0.9}
                onPress={() => onSelect(type.id)}
                style={styles.cardWrapper}
              >
                <LinearGradient
                  colors={type.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cardGradient}
                >
                  <View style={styles.cardContent}>
                    <View style={styles.iconContainer}>
                      {type.icon}
                    </View>
                    <View style={styles.textContainer}>
                      <Text style={[styles.cardTitle, { color: type.color }]}>{type.label}</Text>
                      <Text style={styles.cardDesc}>{type.desc}</Text>
                    </View>
                    
                    {/* Action Icon */}
                    <View style={styles.playIcon}>
                      <PlayCircle size={24} color={type.color} style={{ opacity: 0.8 }} />
                    </View>
                  </View>

                  {/* Decorative Circles */}
                  <View style={[styles.circle, styles.circle1, { borderColor: type.color }]} />
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent', 
  },
  modalContainer: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.background,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    ...shadows.lg,
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 5,
    zIndex: 10, 
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h2,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  closeBtn: {
    padding: 8,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  grid: {
    gap: spacing.md,
  },
  cardWrapper: {
    borderRadius: borderRadius.xl,
    ...shadows.sm,
    backgroundColor: colors.surface,
  },
  cardGradient: {
    padding: spacing.lg,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  cardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    zIndex: 10,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: borderRadius.lg,
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 2,
  },
  cardDesc: {
    fontSize: 13,
    color: '#4B5563', 
    fontWeight: '500',
  },
  playIcon: {
    marginLeft: spacing.sm,
  },
  // Decorative
  circle: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    opacity: 0.1,
  },
  circle1: {
    right: -20,
    top: -20,
    width: 100,
    height: 100,
  },
});
