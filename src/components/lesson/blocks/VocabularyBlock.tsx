import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Dimensions } from 'react-native';
import { VocabularyBlockContent, VocabularyItem } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows, typography } from '../../../theme';
import { ArrowRight, Sparkles } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { PlayAudioButton } from '../PlayAudioButton';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

const { width } = Dimensions.get('window');

interface VocabularyBlockProps {
    data: VocabularyBlockContent;
    onNext: () => void;
}

export function VocabularyBlock({ data, onNext }: VocabularyBlockProps) {
    const { showPinyin } = useLessonSettings();

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <Text style={styles.headerTitle}>New Words</Text>
                    <Text style={styles.headerSubtitle}>Master these terms to unlock the story.</Text>
                </View>

                <View style={styles.listContainer}>
                    {data.items.map((item, index) => (
                        <VocabCard
                            key={index}
                            item={item}
                            index={index}
                            showPinyin={showPinyin}
                        />
                    ))}
                </View>
            </ScrollView>

            <View style={styles.footer}>
                <TouchableOpacity onPress={onNext} activeOpacity={0.9}>
                    <LinearGradient
                        colors={[colors.primary, '#4338ca']} // Indigo 600 -> 700
                        style={styles.continueButton}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                    >
                        <Text style={styles.continueText}>Continue</Text>
                        <ArrowRight size={20} color="white" />
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </View>
    );
}

interface VocabCardProps {
    item: VocabularyItem;
    index: number;
    showPinyin: boolean;
}

function VocabCard({ item, index, showPinyin }: VocabCardProps) {
    const isWeak = item.highlight === 'weak';

    return (
        <Animated.View
            entering={FadeInDown.delay(index * 100).springify()}
            style={styles.cardWrapper}
        >
            {/* Gradient Border for Weak Items */}
            {isWeak ? (
                <LinearGradient
                    colors={['#EF4444', '#F87171'] as const}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.gradientBorder}
                >
                    <CardContent item={item} isWeak={isWeak} showPinyin={showPinyin} />
                </LinearGradient>
            ) : (
                <CardContent item={item} isWeak={isWeak} showPinyin={showPinyin} />
            )}
        </Animated.View>
    );
}

interface CardContentProps {
    item: VocabularyItem;
    isWeak: boolean;
    showPinyin: boolean;
}

function CardContent({ item, isWeak, showPinyin }: CardContentProps) {
    return (
        <View style={[styles.card, isWeak && styles.cardWeakInner]}>
            <View style={styles.textContainer}>
                <View style={styles.topRow}>
                    <Text style={styles.hanzi}>{item.hanzi}</Text>
                    {isWeak && (
                        <View style={styles.weakBadge}>
                            <Text style={styles.weakText}>Weak</Text>
                        </View>
                    )}
                </View>
                {showPinyin && <Text style={styles.pinyin}>{item.pinyin}</Text>}
                <Text style={styles.meaning}>{item.meaning}</Text>
            </View>

            <PlayAudioButton 
                audioUrl={item.audioUrl} 
                size="lg"
                color={isWeak ? '#EF4444' : colors.primary}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        // Background is handled by parent LessonBackground
        paddingTop: spacing.xxl, // More breathing room for vocab cards
    },
    scrollContent: {
        padding: spacing.lg,
        paddingBottom: 120,
    },
    header: {
        marginBottom: spacing.xl,
        marginTop: spacing.md,
    },
    headerTitle: {
        fontSize: 32,
        fontWeight: '800',
        color: colors.textPrimary,
        marginBottom: spacing.xs,
        letterSpacing: -0.5,
    },
    headerSubtitle: {
        fontSize: 16,
        color: colors.textSecondary,
        lineHeight: 24,
    },
    listContainer: {
        gap: spacing.lg,
    },
    cardWrapper: {
        ...shadows.md,
        borderRadius: borderRadius.xl,
        backgroundColor: 'white', // Ensure shadow shows
    },
    gradientBorder: {
        padding: 2,
        borderRadius: borderRadius.xl,
    },
    card: {
        backgroundColor: 'white',
        borderRadius: borderRadius.xl,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 100,
    },
    cardWeakInner: {
        borderRadius: borderRadius.lg + 2, // Adjust for border padding
    },
    textContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: 4,
    },
    hanzi: {
        fontSize: 32,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    weakBadge: {
        backgroundColor: '#FEF2F2',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#FECACA',
    },
    weakText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#EF4444',
        textTransform: 'uppercase',
    },
    pinyin: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.primary,
        marginBottom: 2,
    },
    meaning: {
        fontSize: 16,
        color: colors.textSecondary,
        fontWeight: '500',
    },
    // Footer
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.xl,
        paddingBottom: 40,
    },
    continueButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 18,
        borderRadius: borderRadius.full,
        gap: spacing.sm,
        ...shadows.lg,
    },
    continueText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
});
