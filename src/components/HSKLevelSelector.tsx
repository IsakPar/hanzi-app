import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { ChevronDown, Check, Lock } from 'lucide-react-native';
import { colors, borderRadius, spacing, shadows, typography } from '../theme';

interface HSKLevelSelectorProps {
  currentLevel: number;
  onChangeLevel: (level: number) => void;
}

const LEVELS = [1, 2, 3, 4, 5, 6];

export const HSKLevelSelector: React.FC<HSKLevelSelectorProps> = ({ currentLevel, onChangeLevel }) => {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <TouchableOpacity 
        style={styles.trigger} 
        onPress={() => setVisible(true)} 
        activeOpacity={0.7}
      >
        <View style={styles.badge}>
          <Text style={styles.triggerText}>HSK {currentLevel}</Text>
        </View>
        <ChevronDown size={16} color={colors.textSecondary} />
      </TouchableOpacity>

      <Modal visible={visible} transparent animationType="fade" onRequestClose={() => setVisible(false)}>
        <TouchableOpacity 
          style={styles.overlay} 
          activeOpacity={1} 
          onPress={() => setVisible(false)}
        >
          <View style={styles.dropdown}>
            <Text style={styles.title}>Select Level</Text>
            
            <ScrollView style={{maxHeight: 300}}>
              {LEVELS.map((level) => {
                const isLocked = level > 1; // Mock logic: only HSK 1 is active for now
                const isSelected = level === currentLevel;

                return (
                  <TouchableOpacity
                    key={level}
                    style={[styles.option, isSelected && styles.selectedOption]}
                    onPress={() => {
                      if (!isLocked) {
                        onChangeLevel(level);
                        setVisible(false);
                      }
                    }}
                    activeOpacity={isLocked ? 1 : 0.7}
                  >
                    <View style={styles.optionRow}>
                      <View style={[styles.levelBadge, isSelected ? {backgroundColor: colors.primary} : {backgroundColor: colors.surfaceHighlight}]}>
                        <Text style={[styles.levelText, isSelected && {color: 'white'}]}>{level}</Text>
                      </View>
                      
                      <View style={styles.optionInfo}>
                        <Text style={[styles.optionLabel, isLocked && {color: colors.textTertiary}]}>
                          HSK Level {level}
                        </Text>
                        {isLocked && (
                          <Text style={styles.comingSoon}>Coming Soon</Text>
                        )}
                      </View>

                      {isSelected && <Check size={20} color={colors.primary} />}
                      {isLocked && <Lock size={16} color={colors.textTertiary} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    ...shadows.sm,
  },
  badge: {
    backgroundColor: colors.primary,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: borderRadius.sm,
  },
  triggerText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '700',
  },
  
  // Modal Styles
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dropdown: {
    width: '80%',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.lg,
  },
  title: {
    ...typography.h3,
    marginBottom: spacing.md,
    textAlign: 'center',
    color: colors.textPrimary,
  },
  option: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  selectedOption: {
    backgroundColor: colors.surfaceHighlight,
    borderRadius: borderRadius.md,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderBottomWidth: 0,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  levelBadge: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  levelText: {
    fontWeight: '700',
    fontSize: 14,
    color: colors.textSecondary,
  },
  optionInfo: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  comingSoon: {
    fontSize: 12,
    color: colors.textTertiary,
    marginTop: 2,
  },
});
