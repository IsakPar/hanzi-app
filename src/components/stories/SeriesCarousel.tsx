import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { colors, typography, spacing, borderRadius, shadows } from '../../theme';
import { BookOpen } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { STORY_SERIES } from '../../data/mock';

export function SeriesCarousel() {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Curated Collections</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {STORY_SERIES.map((item) => (
          <TouchableOpacity key={item.id} style={styles.seriesCard} activeOpacity={0.8}>
            <LinearGradient
              colors={[item.color, item.color + 'CC']} // Slightly transparent end
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.seriesGradient}
            >
              <View style={styles.seriesContent}>
                <BookOpen size={24} color="white" style={{ opacity: 0.9 }} />
                <View>
                  <Text style={styles.seriesTitle}>{item.title}</Text>
                  <Text style={styles.seriesCount}>{item.count} Stories</Text>
                </View>
              </View>
              {/* Decorative Circle */}
              <View style={styles.seriesCircle} />
            </LinearGradient>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: spacing.xl,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  horizontalScroll: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  seriesCard: {
    width: 160,
    height: 160, 
    borderRadius: borderRadius.xl,
    ...shadows.md,
  },
  seriesGradient: {
    flex: 1,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    justifyContent: 'flex-end',
    position: 'relative',
    overflow: 'hidden',
  },
  seriesContent: {
    gap: 12,
  },
  seriesTitle: {
    color: 'white',
    fontWeight: '800',
    fontSize: 18,
    marginBottom: 4,
    textShadowColor: 'rgba(0,0,0,0.1)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  seriesCount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    fontWeight: '600',
  },
  seriesCircle: {
    position: 'absolute',
    top: -30,
    right: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
});

