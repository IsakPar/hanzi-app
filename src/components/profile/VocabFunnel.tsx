import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import { ChevronRight } from 'lucide-react-native';

export function VocabFunnel() {
  return (
    <View style={styles.whiteCard}>
      <View style={styles.funnelRow}>
          <View style={styles.funnelItem}>
            <Text style={styles.funnelVal}>120</Text>
            <Text style={styles.funnelLabel}>New</Text>
            <View style={[styles.bar, { backgroundColor: '#E0E7FF', height: 4 }]} />
          </View>
          <ChevronRight size={16} color={colors.textTertiary} />
          <View style={styles.funnelItem}>
            <Text style={styles.funnelVal}>450</Text>
            <Text style={styles.funnelLabel}>Learning</Text>
            <View style={[styles.bar, { backgroundColor: '#818CF8', height: 6 }]} />
          </View>
          <ChevronRight size={16} color={colors.textTertiary} />
          <View style={styles.funnelItem}>
            <Text style={[styles.funnelVal, { color: colors.success }]}>850</Text>
            <Text style={styles.funnelLabel}>Mastered</Text>
            <View style={[styles.bar, { backgroundColor: colors.success, height: 8 }]} />
          </View>
      </View>
      <View style={styles.funnelFooter}>
        <Text style={styles.funnelSub}>+42 words moved to Mastered this week</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  whiteCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  funnelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  funnelItem: {
    alignItems: 'center',
    flex: 1,
  },
  funnelVal: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  funnelLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  bar: {
    width: '80%',
    borderRadius: 2,
  },
  funnelFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingTop: spacing.md,
    alignItems: 'center',
  },
  funnelSub: {
    fontSize: 13,
    color: colors.textSecondary,
    fontWeight: '500',
  },
});

