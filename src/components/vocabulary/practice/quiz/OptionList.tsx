import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../../../theme';
import { Check, X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

interface OptionListProps {
  options: string[];
  correctOption: string;
  wrongAnswers: string[]; // List of options user already clicked (WRONG ones)
  onSelect: (opt: string) => void;
  shakeStyle: any;
  tempCorrectSelection?: string | null; // For that brief moment of Green before context
}

export function OptionList({ options, correctOption, wrongAnswers, onSelect, shakeStyle, tempCorrectSelection }: OptionListProps) {
  return (
    <Animated.View 
      style={styles.container}
      entering={FadeInDown}
      exiting={FadeOut}
    >
      {options.map((opt, i) => {
        const isWrong = wrongAnswers.includes(opt);
        const isCorrectSelected = tempCorrectSelection === opt;
        
        let bgColors = ['#FFFFFF', '#F8FAFC'];
        let borderColor = colors.border;
        let icon = null;
        let styleMod = null;

        if (isWrong) {
           bgColors = ['#FEF2F2', '#FEE2E2']; // Red
           borderColor = '#EF4444';
           icon = <X size={20} color="#EF4444" />;
           styleMod = shakeStyle; // Only wrong answers shake? Or the whole container?
           // If we want only the wrong card to shake, pass style here.
           // But shakeStyle is a shared value, if we trigger it, all components using it shake.
           // Usually we shake the whole container or just the wrong one.
           // For now, let's apply it.
        } else if (isCorrectSelected) {
           bgColors = ['#F0FDF4', '#DCFCE7']; // Green
           borderColor = '#10B981';
           icon = <Check size={20} color="#10B981" />;
        }

        return (
          <Animated.View key={i} style={[isWrong ? styleMod : null]}>
            <TouchableOpacity 
              activeOpacity={0.9}
              disabled={isWrong || !!tempCorrectSelection} // Disable if wrong OR if we successfully picked right
              onPress={() => onSelect(opt)}
              style={[styles.optionWrapper, { borderColor, opacity: isWrong ? 0.6 : 1 }]}
            >
              <LinearGradient
                colors={bgColors}
                style={styles.optionGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={[
                  styles.optionText, 
                  isCorrectSelected && styles.textSuccess, 
                  isWrong && styles.textError
                ]}>
                  {opt}
                </Text>
                {icon}
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  optionWrapper: {
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    ...shadows.sm,
    backgroundColor: 'white',
  },
  optionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
  },
  optionText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  textSuccess: { color: '#059669' },
  textError: { color: '#DC2626' },
});
