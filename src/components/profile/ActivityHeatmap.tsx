import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import { Zap, Book, Clock } from 'lucide-react-native';
import { MOCK_HEATMAP_WEEKS } from '../../data/mock';

export function ActivityHeatmap() {
  return (
    <View style={styles.whiteCard}>
      <View style={styles.heatmapContainer}>
        {/* Day Labels */}
        <View style={styles.dayLabels}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => (
            <Text key={index} style={styles.dayLabelText}>{day}</Text>
          ))}
        </View>
        
        {/* Grid (Weeks as Columns) */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.gridWeeks}>
            {MOCK_HEATMAP_WEEKS.map((week, wIndex) => (
              <View key={wIndex} style={styles.weekColumn}>
                {week.map((level, dIndex) => (
                  <View 
                    key={dIndex} 
                    style={[
                      styles.heatmapSquare, 
                      { 
                        backgroundColor: level === 0 ? '#F3F4F6' : 
                                       level === 1 ? '#C7D2FE' : 
                                       level === 2 ? '#818CF8' : '#4F46E5'
                      }
                    ]} 
                  />
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
      
      <View style={styles.immersionStats}>
          <View style={styles.immersionItem}>
            <Book size={16} color={colors.textSecondary} />
            <Text style={styles.immersionText}>24k Chars Read</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.immersionItem}>
            <Clock size={16} color={colors.textSecondary} />
            <Text style={styles.immersionText}>42.5 Hours</Text>
          </View>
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
  heatmapContainer: {
    flexDirection: 'row',
    marginBottom: spacing.lg,
  },
  dayLabels: {
    marginRight: 8,
    paddingTop: 0, 
    justifyContent: 'space-between',
    height: (14 * 7) + (4 * 6),
  },
  dayLabelText: {
    fontSize: 10,
    color: colors.textTertiary,
    height: 14,
    lineHeight: 14,
    textAlign: 'center',
  },
  gridWeeks: {
    flexDirection: 'row',
    gap: 4,
  },
  weekColumn: {
    gap: 4,
  },
  heatmapSquare: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
  immersionStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  immersionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  immersionText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  divider: {
    width: 1,
    height: 20,
    backgroundColor: colors.divider,
  },
});

