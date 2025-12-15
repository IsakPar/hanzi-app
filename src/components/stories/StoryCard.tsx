import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors, borderRadius, shadows } from '../../theme';
import { Headphones, Check, Download } from 'lucide-react-native';

export interface Story {
  id: string | number;
  title: string;
  level: string;
  duration: string;
  imageColor: string;
  downloaded?: boolean;
  featured?: boolean;
}

interface StoryCardProps {
  story: Story;
  onPress?: () => void;
}

export function StoryCard({ story, onPress }: StoryCardProps) {
  return (
    <TouchableOpacity style={styles.storyCard} activeOpacity={0.7} onPress={onPress}>
      <View style={[styles.storyImage, { backgroundColor: story.imageColor }]}>
        {story.featured && (
          <View style={styles.featuredBadge}>
            <Text style={styles.featuredText}>FEATURED</Text>
          </View>
        )}
        <Headphones size={32} color="white" style={{ opacity: 0.9 }} />
        
        {story.downloaded ? (
          <View style={styles.downloadBadge}>
             <Check size={12} color="white" strokeWidth={4} />
          </View>
        ) : (
          <TouchableOpacity style={styles.downloadAction}>
             <Download size={14} color="white" />
          </TouchableOpacity>
        )}
      </View>
      <View style={styles.storyInfo}>
        <Text style={styles.storyTitle} numberOfLines={1}>{story.title}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.storyLevel}>{story.level}</Text>
          <Text style={styles.dot}>•</Text>
          <Text style={styles.durationText}>{story.duration}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  storyCard: {
    width: 140,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
  },
  storyImage: {
    width: 140,
    height: 140,
    borderRadius: borderRadius.lg,
    marginBottom: 8,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  featuredBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  featuredText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '800',
  },
  downloadBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: colors.success,
    padding: 4,
    borderRadius: 10,
  },
  downloadAction: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.4)',
    padding: 6,
    borderRadius: 12,
  },
  storyInfo: {
    paddingHorizontal: 2,
  },
  storyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  storyLevel: {
    fontSize: 12,
    color: colors.success,
    fontWeight: '600',
  },
  dot: {
    fontSize: 12,
    color: colors.textTertiary,
    marginHorizontal: 4,
  },
  durationText: {
    fontSize: 12,
    color: colors.textTertiary,
  },
});

