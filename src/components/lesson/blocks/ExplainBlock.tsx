/**
 * ExplainBlock - Independent component for explanation/grammar content
 * Shows a title, description, and optional examples
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ExplainBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { BookOpen } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { BlockHeader } from '../BlockHeader';
import { useLessonSettings } from '../../../context/LessonSettingsContext';
import { PlayAudioButton } from '../PlayAudioButton';
import { BlockFooter } from '../BlockFooter';

interface ExplainBlockProps {
    data: ExplainBlockContent;
    onNext: () => void;
    onBack?: () => void;
}

export function ExplainBlock({ data, onNext, onBack }: ExplainBlockProps) {
    const { showPinyin } = useLessonSettings();

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={BookOpen}
                iconColor={colors.primary}
                title={data.title || 'Explanation'}
                subtitle="Learn this concept"
            />

            <View style={styles.mainContent}>
                {/* Main explanation card */}
                <View style={styles.card}>
                    <Text style={styles.description}>{data.description}</Text>
                </View>

                {/* Examples if any */}
                {data.examples && data.examples.length > 0 && (
                    <View style={styles.examplesSection}>
                        <Text style={styles.sectionLabel}>Examples</Text>
                        {data.examples.map((ex, index) => (
                            <Animated.View
                                key={index}
                                entering={FadeInDown.delay(100 + index * 80)}
                                style={styles.exampleCard}
                            >
                                <View style={styles.exampleContent}>
                                    <Text style={styles.exampleHanzi}>{ex.hanzi}</Text>
                                    {showPinyin && ex.pinyin && (
                                        <Text style={styles.examplePinyin}>{ex.pinyin}</Text>
                                    )}
                                    {ex.translation && (
                                        <Text style={styles.exampleTranslation}>{ex.translation}</Text>
                                    )}
                                </View>
                                {ex.audioUrl && (
                                    <PlayAudioButton audioUrl={ex.audioUrl} size="sm" />
                                )}
                            </Animated.View>
                        ))}
                    </View>
                )}
            </View>

            <BlockFooter onNext={onNext} onBack={onBack} nextLabel="Got it" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.xxl * 1.5,
    },
    mainContent: {
        flex: 1,
        padding: spacing.lg,
        marginTop: spacing.md,
    },
    card: {
        backgroundColor: 'white',
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        ...shadows.sm,
    },
    description: {
        fontSize: 18,
        lineHeight: 28,
        color: colors.textPrimary,
    },
    examplesSection: {
        marginTop: spacing.xl,
    },
    sectionLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: spacing.md,
    },
    exampleCard: {
        backgroundColor: 'white',
        borderRadius: borderRadius.lg,
        padding: spacing.lg,
        marginBottom: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        ...shadows.sm,
    },
    exampleContent: {
        flex: 1,
    },
    exampleHanzi: {
        fontSize: 22,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    examplePinyin: {
        fontSize: 14,
        color: colors.primary,
        marginTop: 2,
    },
    exampleTranslation: {
        fontSize: 14,
        color: colors.textSecondary,
        marginTop: 4,
        fontStyle: 'italic',
    },
});


