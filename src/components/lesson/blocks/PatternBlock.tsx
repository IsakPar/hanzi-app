import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { PatternBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LayoutList } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { PlayAudioButton } from '../PlayAudioButton';
import { useLessonSettings } from '../../../context/LessonSettingsContext';
import { BlockFooter } from '../BlockFooter';

interface PatternBlockProps {
    data: PatternBlockContent;
    onNext: () => void;
    onBack?: () => void;
}

export function PatternBlock({ data, onNext, onBack }: PatternBlockProps) {
    const { showPinyin } = useLessonSettings();
    const { title, template, examples } = data.content;

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.iconContainer}>
                        <LayoutList size={24} color={colors.primary} />
                    </View>
                    <Text style={styles.title}>{title}</Text>
                </View>

                {/* Template Card */}
                <Animated.View entering={FadeInDown.delay(100).springify()}>
                    <LinearGradient
                        colors={['#EEF2FF', '#E0E7FF'] as const}
                        style={styles.templateCard}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <Text style={styles.templateText}>{template}</Text>
                    </LinearGradient>
                </Animated.View>

                {/* Examples */}
                {examples && examples.length > 0 && (
                    <View style={styles.examplesContainer}>
                        <Text style={styles.sectionLabel}>Examples</Text>
                        {examples.map((ex, index) => (
                            <Animated.View
                                key={index}
                                entering={FadeInDown.delay(200 + (index * 100)).springify()}
                                style={styles.exampleCard}
                            >
                                <View style={styles.exampleContent}>
                                    <View style={styles.textContent}>
                                        <Text style={styles.chineseText}>{ex.hanzi}</Text>
                                        {showPinyin && <Text style={styles.pinyinText}>{ex.pinyin}</Text>}
                                        <View style={styles.divider} />
                                        <Text style={styles.translationText}>{ex.translation}</Text>
                                    </View>
                                    {ex.audioUrl && (
                                        <PlayAudioButton audioUrl={ex.audioUrl} size="md" />
                                    )}
                                </View>
                            </Animated.View>
                        ))}
                    </View>
                )}

            </ScrollView>

            <BlockFooter onNext={onNext} onBack={onBack} nextLabel="Got it" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.xxl * 1.5,
    },
    scrollContent: {
        padding: spacing.lg,
        paddingBottom: 120,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
        gap: spacing.md,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#EEF2FF',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: '800',
        color: colors.textPrimary,
        flex: 1,
    },
    templateCard: {
        padding: spacing.xl,
        borderRadius: borderRadius.xl,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: '#C7D2FE',
    },
    templateText: {
        fontSize: 20,
        lineHeight: 30,
        color: '#312E81',
        fontWeight: '600',
        textAlign: 'center',
    },
    examplesContainer: {
        gap: spacing.md,
    },
    sectionLabel: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.textSecondary,
        textTransform: 'uppercase',
        letterSpacing: 1,
        marginBottom: spacing.xs,
    },
    exampleCard: {
        backgroundColor: 'white',
        padding: spacing.lg,
        borderRadius: borderRadius.xl,
        ...shadows.sm,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
    },
    exampleContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    textContent: {
        flex: 1,
        marginRight: spacing.md,
    },
    chineseText: {
        fontSize: 22,
        fontWeight: '600',
        color: colors.textPrimary,
        marginBottom: 4,
    },
    pinyinText: {
        fontSize: 16,
        color: colors.primary,
        marginBottom: spacing.md,
        fontWeight: '500',
    },
    divider: {
        height: 1,
        backgroundColor: colors.border,
        marginBottom: spacing.md,
    },
    translationText: {
        fontSize: 16,
        color: colors.textSecondary,
        fontStyle: 'italic',
    },
});

