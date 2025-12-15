import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../../theme';
import { CheckCircle2, Clock, PlayCircle } from 'lucide-react-native';
import { AI_HISTORY } from '../../data/mock';

const { width } = Dimensions.get('window');
const GRID_ITEM_WIDTH = (width - spacing.lg * 2 - spacing.md) / 2;

export function HistoryGrid() {
  return (
    <View style={styles.gridContainer}>
      {AI_HISTORY.map((item) => (
        <TouchableOpacity key={item.id} style={styles.gridItem} activeOpacity={0.7}>
          <View style={styles.cardHeader}>
            <View style={[styles.topicTag, { backgroundColor: item.color + '15' }]}>
              <Text style={[styles.topicText, { color: item.color }]}>{item.topic}</Text>
            </View>
            {item.completed && <CheckCircle2 size={16} color={colors.success} />}
          </View>
          
          <Text style={styles.cardTitle} numberOfLines={2}>{item.title}</Text>
          
          <View style={styles.cardFooter}>
            <View style={styles.meta}>
              <Clock size={12} color={colors.textTertiary} />
              <Text style={styles.duration}>{item.duration}</Text>
            </View>
            <PlayCircle size={24} color={item.color} />
          </View>

          {/* Subtle Card Decoration */}
          <View style={[styles.miniCircle, { borderColor: item.color }]} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  gridItem: {
    width: GRID_ITEM_WIDTH,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
    minHeight: 130,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  topicTag: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  topicText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 12,
    lineHeight: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  duration: {
    fontSize: 12,
    color: colors.textTertiary,
    fontWeight: '500',
  },
  miniCircle: {
    position: 'absolute',
    bottom: -10,
    right: -10,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    opacity: 0.1,
  },
});

