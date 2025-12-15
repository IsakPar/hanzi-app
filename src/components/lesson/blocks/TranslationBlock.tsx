import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { TranslationBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, Layout } from 'react-native-reanimated';
import { Check, X, Languages } from 'lucide-react-native';
import { BlockHeader } from '../BlockHeader';
import { useLessonFeedback } from '../../../hooks/useLessonFeedback';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
}

interface TranslationBlockProps {
    data: TranslationBlockContent;
    onNext: (result?: BlockResult) => void;
}

export function TranslationBlock({ data, onNext }: TranslationBlockProps) {
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
    const [attempts, setAttempts] = useState(0);
    const startTime = React.useRef(Date.now());
    const { showPinyin } = useLessonSettings();
    const { playCorrect, playWrong } = useLessonFeedback();

    const handleSelect = (option: string) => {
        if (isCorrect === true) return;

        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setSelectedOption(option);
        const correct = option === data.correctAnswer;
        setIsCorrect(correct);
        const durationMs = Date.now() - startTime.current;

        if (correct) {
            playCorrect();
            setTimeout(() => {
                onNext({
                    correct: true,
                    durationMs,
                    attempts: newAttempts,
                });
            }, 800);
        } else {
            playWrong();
            if (newAttempts >= 3) {
                // After 3 failures, show correct and move on
                setTimeout(() => {
                    setSelectedOption(data.correctAnswer);
                    setIsCorrect(true);
                    setTimeout(() => {
                        onNext({
                            correct: false,
                            durationMs,
                            attempts: newAttempts,
                        });
                    }, 1000);
                }, 800);
            }
        }
    };

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={Languages}
                iconColor={colors.primary}
                title="Translate"
                subtitle="Choose the correct translation"
                audioUrl={data.audioUrl}
                showPinyinToggle={true}
            />

            <View style={styles.sourceCard}>
                <Text style={styles.sourceText}>{data.sourceSentence}</Text>
            </View>

            <View style={styles.optionsContainer}>
                {data.options.map((option, index) => {
                    const isSelected = selectedOption === option;
                    const isWrong = isSelected && isCorrect === false;
                    const isRight = isSelected && isCorrect === true;

                    return (
                        <TouchableOpacity
                            key={index}
                            onPress={() => handleSelect(option)}
                            activeOpacity={0.8}
                            disabled={isCorrect === true || attempts >= 3}
                        >
                            <Animated.View
                                layout={Layout.springify()}
                                entering={FadeIn.delay(index * 100)}
                            >
                                <LinearGradient
                                    colors={
                                        isRight ? [colors.success, colors.success] :
                                            isWrong ? [colors.error, colors.error] :
                                                ['white', 'white']
                                    }
                                    style={[styles.optionCard, !isSelected && styles.optionCardShadow]}
                                >
                                    <View style={styles.optionContent}>
                                        <Text style={[
                                            styles.optionText,
                                            (isRight || isWrong) && { color: 'white' }
                                        ]}>
                                            {option}
                                        </Text>

                                        {/* Mock Pinyin for options if enabled */}
                                        {showPinyin && (
                                            <Text style={[
                                                styles.optionPinyin,
                                                (isRight || isWrong) && { color: 'rgba(255,255,255,0.8)' }
                                            ]}>
                                                (pinyin placeholder)
                                            </Text>
                                        )}
                                    </View>

                                    {/* Status Icon */}
                                    {isRight && <Check color="white" size={20} style={styles.icon} />}
                                    {isWrong && <X color="white" size={20} style={styles.icon} />}
                                </LinearGradient>
                            </Animated.View>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing.lg,
        justifyContent: 'center',
        paddingTop: spacing.lg,
    },
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    instruction: {
        color: colors.textSecondary,
        fontSize: 16,
        textTransform: 'uppercase',
        letterSpacing: 1,
        fontWeight: '600',
    },
    pinyinToggle: {
        padding: 8,
        backgroundColor: '#F1F5F9',
        borderRadius: borderRadius.full,
    },
    sourceCard: {
        backgroundColor: '#1E293B', // Slate 800
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        marginBottom: spacing.xxl,
        alignItems: 'center',
        ...shadows.md,
    },
    sourceText: {
        fontSize: 24,
        fontWeight: '600',
        color: 'white',
        textAlign: 'center',
        lineHeight: 36,
    },
    optionsContainer: {
        gap: spacing.md,
    },
    optionCard: {
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: borderRadius.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    optionCardShadow: {
        ...shadows.sm,
    },
    optionContent: {
        alignItems: 'center',
    },
    optionText: {
        fontSize: 18,
        fontWeight: '600',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    optionPinyin: {
        fontSize: 12,
        color: colors.textSecondary,
        marginTop: 2,
    },
    icon: {
        position: 'absolute',
        right: 20,
    },
});
