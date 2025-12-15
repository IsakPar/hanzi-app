import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { GrammarBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { ArrowRight, ArrowLeft, BookOpen } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

interface GrammarBlockProps {
    data: GrammarBlockContent;
    onNext: () => void;
    onBack?: () => void;
}

export function GrammarBlock({ data, onNext, onBack }: GrammarBlockProps) {
    const { showPinyin } = useLessonSettings();
    
    // Check if examples exist and have content
    const hasExamples = data.examples && data.examples.length > 0;

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.iconContainer}>
                        <BookOpen size={24} color={colors.primary} />
                    </View>
                    <Text style={styles.title}>{data.title}</Text>
                </View>

                {/* Main Rule Card */}
                <Animated.View entering={FadeInDown.delay(100).springify()}>
                    <LinearGradient
                        colors={['#EEF2FF', '#E0E7FF'] as const}
                        style={styles.ruleCard}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                    >
                        <Text style={styles.ruleDescription}>{data.description}</Text>
                    </LinearGradient>
                </Animated.View>

                {/* Examples - Only show if they exist */}
                {hasExamples && (
                    <View style={styles.examplesContainer}>
                        <Text style={styles.sectionLabel}>Examples</Text>
                        {data.examples.map((ex, index) => (
                            <Animated.View
                                key={index}
                                entering={FadeInDown.delay(200 + (index * 100)).springify()}
                                style={styles.exampleCard}
                            >
                                <Text style={styles.chineseText}>{ex.sentence}</Text>
                                {showPinyin && <Text style={styles.pinyinText}>{ex.pinyin}</Text>}
                                <View style={styles.divider} />
                                <Text style={styles.translationText}>{ex.translation}</Text>
                            </Animated.View>
                        ))}
                    </View>
                )}

            </ScrollView>

            {/* Footer with Back + Continue buttons */}
            <View style={styles.footer}>
                <View style={styles.buttonRow}>
                    {onBack && (
                        <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.7}>
                            <ArrowLeft size={20} color={colors.textSecondary} />
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={onNext} activeOpacity={0.9} style={styles.continueWrapper}>
                        <LinearGradient
                            colors={[colors.primary, '#4338ca'] as const}
                            style={styles.continueButton}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                        >
                            <Text style={styles.continueText}>Got it</Text>
                            <ArrowRight size={20} color="white" />
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </View>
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
        paddingBottom: 140,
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
    ruleCard: {
        padding: spacing.xl,
        borderRadius: borderRadius.xl,
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: '#C7D2FE',
    },
    ruleDescription: {
        fontSize: 18,
        lineHeight: 28,
        color: '#312E81',
        fontWeight: '500',
    },
    
    // Examples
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

    // Footer
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.lg,
        paddingBottom: 40,
    },
    buttonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    backButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
        borderWidth: 1,
        borderColor: colors.border,
    },
    continueWrapper: {
        flex: 1,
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
