/**
 * QuizBlock - Multiple choice question block
 * 
 * Uses useQuizLogic hook for clean state management.
 * Automatically resets when question changes (fixes reading comprehension bug).
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { QuizBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, useAnimatedStyle, withSpring, useSharedValue } from 'react-native-reanimated';
import { Check, X, HelpCircle, ArrowRight } from 'lucide-react-native';
import { useQuizLogic } from '../../../hooks/useQuizLogic';
import { MixedTextWithPinyin } from '../MixedTextWithPinyin';

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
    targetVocabId?: string;
}

interface QuizBlockProps {
    data: QuizBlockContent;
    onNext: (result?: BlockResult) => void;
}

export function QuizBlock({ data, onNext }: QuizBlockProps) {
    // Use the hook for all quiz logic - automatically resets on question change!
    const {
        selectedOption,
        wrongAnswers,
        isCorrect,
        isSoftFail,
        handleSelect,
        isOptionDisabled,
    } = useQuizLogic(
        {
            id: data.id,
            question: data.question,
            correctAnswer: data.correctAnswer,
            targetVocabId: (data as any).targetVocabId,
        },
        onNext,
        { successDelay: 800, maxAttempts: 3 }
    );

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

                {/* Question Header */}
                <View style={styles.header}>
                    <View style={styles.iconBadge}>
                        <HelpCircle size={32} color="white" />
                    </View>
                    <View style={styles.questionContent}>
                        <MixedTextWithPinyin 
                            text={data.question}
                            pinyin={data.questionPinyin}
                            textSize={26}
                            pinyinSize={14}
                            textStyle={styles.questionText}
                            pinyinStyle={styles.questionPinyin}
                            center
                        />
                    </View>
                </View>

                {/* Options */}
                <View style={styles.optionsContainer}>
                    {data.options.map((option, index) => (
                        <QuizOption
                            key={`${data.question}-${index}`} // Unique key per question
                            option={option}
                            index={index}
                            isSelected={selectedOption === option}
                            isWrong={wrongAnswers.has(option)}
                            isCorrect={isCorrect && selectedOption === option}
                            isDisabled={isOptionDisabled(option)}
                            onSelect={() => handleSelect(option)}
                        />
                    ))}
                </View>

                {/* Explanation (Show after correct or soft fail) */}
                {(isCorrect || isSoftFail) && data.explanation && (
                    <Animated.View entering={FadeInDown} style={styles.explanationCard}>
                        <Text style={styles.explanationTitle}>
                            {isCorrect ? '✓ Correct!' : 'The correct answer was:'}
                        </Text>
                        {isSoftFail && !isCorrect && (
                            <Text style={styles.correctAnswerText}>{data.correctAnswer}</Text>
                        )}
                        <Text style={styles.explanationText}>{data.explanation}</Text>
                    </Animated.View>
                )}

                {/* Soft Fail Continue Button */}
                {isSoftFail && !isCorrect && (
                    <TouchableOpacity 
                        onPress={() => onNext({ correct: false, durationMs: 0, attempts: 3 })}
                        activeOpacity={0.9}
                        style={styles.continueButtonContainer}
                    >
                        <LinearGradient
                            colors={['#F59E0B', '#D97706']}
                            style={styles.continueButton}
                        >
                            <Text style={styles.continueText}>Continue</Text>
                            <ArrowRight size={20} color="white" />
                        </LinearGradient>
                    </TouchableOpacity>
                )}

            </ScrollView>
        </View>
    );
}

function QuizOption({ option, index, isSelected, isWrong, isCorrect, isDisabled, onSelect }: {
    option: string;
    index: number;
    isSelected: boolean;
    isWrong: boolean;
    isCorrect: boolean;
    isDisabled: boolean;
    onSelect: () => void;
}) {
    const scale = useSharedValue(1);

    React.useEffect(() => {
        if (isSelected || isWrong) {
            scale.value = withSpring(isSelected ? 1.02 : 1);
        } else {
            scale.value = withSpring(1);
        }
    }, [isSelected, isWrong]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    let bgColors: readonly [string, string] = ['white', 'white'];
    let textColor = colors.textPrimary;

    if (isCorrect) {
        bgColors = [colors.success, colors.success] as const;
        textColor = 'white';
    } else if (isWrong) {
        bgColors = [colors.error, colors.error] as const;
        textColor = 'white';
    }

    return (
        <Animated.View entering={FadeInDown.delay(index * 80).springify()} style={animatedStyle}>
            <TouchableOpacity
                onPress={onSelect}
                activeOpacity={0.9}
                disabled={isDisabled}
            >
                <LinearGradient
                    colors={bgColors}
                    style={styles.optionCard}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                >
                    <Text style={[styles.optionText, { color: textColor }]}>{option}</Text>

                    {/* Show Check if correct, X if wrong */}
                    {isCorrect && (
                        <View style={styles.checkBadge}>
                            <Check size={20} color="#059669" />
                        </View>
                    )}
                    {isWrong && (
                        <View style={styles.checkBadge}>
                            <X size={20} color="#DC2626" />
                        </View>
                    )}
                </LinearGradient>
            </TouchableOpacity>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.lg,
    },
    scrollContent: {
        padding: spacing.lg,
        paddingBottom: 100,
    },
    header: {
        alignItems: 'center',
        marginBottom: spacing.xl,
        marginTop: spacing.md,
    },
    iconBadge: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#818CF8',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.lg,
        ...shadows.md,
    },
    questionContent: {
        flex: 1,
        alignItems: 'center',
        marginTop: spacing.md,
    },
    questionText: {
        fontSize: 26,
        fontWeight: '800',
        color: colors.textPrimary,
        textAlign: 'center',
        lineHeight: 34,
    },
    questionPinyin: {
        fontSize: 14,
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: 4,
    },
    optionsContainer: {
        gap: spacing.md,
        marginBottom: spacing.xl,
    },
    optionCard: {
        padding: spacing.lg,
        borderRadius: borderRadius.xl,
        backgroundColor: 'white',
        ...shadows.sm,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 70,
    },
    optionText: {
        fontSize: 18,
        fontWeight: '600',
        flex: 1,
    },
    checkBadge: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: spacing.md,
    },
    explanationCard: {
        backgroundColor: '#F8FAFC',
        padding: spacing.lg,
        borderRadius: borderRadius.xl,
        borderLeftWidth: 4,
        borderLeftColor: colors.primary,
        marginBottom: spacing.lg,
    },
    explanationTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: spacing.xs,
    },
    correctAnswerText: {
        fontSize: 24,
        fontWeight: '700',
        color: colors.success,
        marginBottom: spacing.sm,
    },
    explanationText: {
        fontSize: 16,
        color: colors.textSecondary,
        lineHeight: 24,
    },
    continueButtonContainer: {
        marginTop: spacing.md,
    },
    continueButton: {
        paddingVertical: 16,
        borderRadius: borderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: spacing.sm,
        ...shadows.md,
    },
    continueText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
});
