/**
 * FillInBlankBlock - Clean text-flow style matching IntruderBlock
 * User taps to select the word that fills the blank
 */

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { FillBlankBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, useAnimatedStyle, withSequence, withTiming, useSharedValue } from 'react-native-reanimated';
import { ArrowRight, PenLine, AlertCircle } from 'lucide-react-native';
import { BlockHeader } from '../BlockHeader';
import { useLessonFeedback } from '../../../hooks/useLessonFeedback';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
    targetVocabId?: string;
}

interface FillInBlankBlockProps {
    data: FillBlankBlockContent;
    onNext: (result?: BlockResult) => void;
}

export function FillInBlankBlock({ data, onNext }: FillInBlankBlockProps) {
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'soft_fail'>('idle');
    const [attempts, setAttempts] = useState(0);
    const [disabledOptions, setDisabledOptions] = useState<Set<string>>(new Set());
    const [shakeTrigger, setShakeTrigger] = useState(0);
    const startTime = React.useRef(Date.now());
    const { showPinyin } = useLessonSettings();
    const { playCorrect, playWrong } = useLessonFeedback();

    const handleSelect = (option: string) => {
        if (status === 'success' || status === 'soft_fail') return;
        if (disabledOptions.has(option)) return;

        setSelectedOption(option);
        
        const durationMs = Date.now() - startTime.current;

        if (option === data.correctOption) {
            playCorrect();
            setStatus('success');
            setTimeout(() => {
                onNext({
                    correct: true,
                    durationMs,
                    attempts: attempts + 1,
                    targetVocabId: (data as any).targetVocabId,
                });
            }, 800);
        } else {
            playWrong();
            const newAttempts = attempts + 1;
            setAttempts(newAttempts);
            setStatus('error');
            setShakeTrigger(prev => prev + 1);

            if (newAttempts >= 3) {
                setStatus('soft_fail');
                setSelectedOption(data.correctOption);
            } else {
                setDisabledOptions(prev => new Set([...prev, option]));
                setTimeout(() => {
                    setSelectedOption(null);
                    setStatus('idle');
                }, 800);
            }
        }
    };

    // Get sentence parts
    const sentenceParts = data.sentenceParts || ['', ''];
    const part1 = sentenceParts[0] || '';
    const part2 = sentenceParts[1] || '';

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={PenLine}
                iconColor={colors.primary}
                title="Fill in the Blank"
                subtitle="Choose the word that fits"
                audioUrl={data.audioUrl}
            />

            {/* Main content - centered */}
            <View style={styles.mainContent}>
                {/* Sentence with blank */}
                <SentenceWithBlank
                    part1={part1}
                    part2={part2}
                    selectedWord={selectedOption}
                    status={status}
                    shakeTrigger={shakeTrigger}
                />

                {/* Soft fail message */}
                {status === 'soft_fail' && (
                    <Animated.View entering={FadeIn} style={styles.softFailContainer}>
                        <AlertCircle size={20} color="#D97706" />
                        <Text style={styles.softFailText}>The correct answer is shown above</Text>
                    </Animated.View>
                )}

                {/* Word options - flowing text */}
                {status !== 'success' && (
                    <View style={styles.optionsContainer}>
                        {data.options.map((option, index) => {
                            const isDisabled = disabledOptions.has(option);
                            const isSelected = selectedOption === option;
                            
                            return (
                                <OptionWord
                                    key={index}
                                    word={option}
                                    showPinyin={showPinyin}
                                    isDisabled={isDisabled}
                                    isSelected={isSelected}
                                    status={status}
                                    index={index}
                                    onPress={() => handleSelect(option)}
                                />
                            );
                        })}
                    </View>
                )}
            </View>

            {/* Footer */}
            <View style={styles.footer}>
                {(status === 'soft_fail' || status === 'success') && (
                    <TouchableOpacity
                        onPress={() => {
                            const durationMs = Date.now() - startTime.current;
                            onNext({
                                correct: status === 'success',
                                durationMs,
                                attempts,
                                targetVocabId: (data as any).targetVocabId,
                            });
                        }}
                        activeOpacity={0.9}
                    >
                        <LinearGradient
                            colors={status === 'success' ? [colors.success, '#047857'] : ['#F59E0B', '#D97706']}
                            style={styles.actionButton}
                        >
                            <Text style={styles.actionText}>Continue</Text>
                            <ArrowRight color="white" size={20} />
                        </LinearGradient>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

function SentenceWithBlank({ part1, part2, selectedWord, status, shakeTrigger }: any) {
    const translateX = useSharedValue(0);

    React.useEffect(() => {
        if (status === 'error') {
            translateX.value = withSequence(
                withTiming(-4, { duration: 50 }),
                withTiming(4, { duration: 50 }),
                withTiming(-4, { duration: 50 }),
                withTiming(4, { duration: 50 }),
                withTiming(0, { duration: 50 })
            );
        }
    }, [shakeTrigger]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: translateX.value }],
    }));

    const getBlankColor = () => {
        if (status === 'success' || status === 'soft_fail') return colors.success;
        if (status === 'error') return colors.error;
        return colors.primary;
    };

    return (
        <View style={styles.sentenceContainer}>
            <Text style={styles.sentenceText}>{part1}</Text>
            <Animated.View style={[styles.blankWrapper, animatedStyle]}>
                {selectedWord ? (
                    <Text style={[styles.blankText, { color: getBlankColor() }]}>
                        {selectedWord}
                    </Text>
                ) : (
                    <View style={styles.blankLine} />
                )}
            </Animated.View>
            <Text style={styles.sentenceText}>{part2}</Text>
        </View>
    );
}

function OptionWord({ word, showPinyin, isDisabled, isSelected, status, index, onPress }: any) {
    const getColor = () => {
        if (isDisabled) return '#D1D5DB';
        if (isSelected && status === 'error') return colors.error;
        return colors.textPrimary;
    };

    return (
        <Animated.View entering={FadeIn.delay(index * 50)} style={styles.wordWrapper}>
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={isDisabled ? 1 : 0.6}
                disabled={isDisabled || status === 'success' || status === 'soft_fail'}
                style={styles.wordTouchable}
            >
                <Text style={[styles.optionText, { color: getColor() }, isDisabled && styles.optionTextDisabled]}>
                    {word}
                </Text>
                <Text style={[styles.pinyinText, { opacity: showPinyin ? 1 : 0 }, isDisabled && styles.pinyinDisabled]}>
                    {' '}
                </Text>
            </TouchableOpacity>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.xxl * 1.5,
        paddingHorizontal: spacing.lg,
    },

    // Main content - centered
    mainContent: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Sentence with blank
    sentenceContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'baseline',
        paddingHorizontal: spacing.md,
        marginBottom: spacing.xxl,
    },
    sentenceText: {
        fontSize: 32,
        fontWeight: '500',
        color: colors.textPrimary,
    },
    blankWrapper: {
        marginHorizontal: spacing.xs,
        minWidth: 60,
        alignItems: 'center',
    },
    blankText: {
        fontSize: 38,
        fontWeight: '700',
        textDecorationLine: 'underline',
    },
    blankLine: {
        width: 60,
        height: 4,
        backgroundColor: '#CBD5E1',
        borderRadius: 2,
        marginTop: 24,
    },

    // Soft fail
    softFailContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: spacing.xl,
    },
    softFailText: {
        color: '#D97706',
        fontWeight: '600',
        fontSize: 14,
    },

    // Options - flowing text
    optionsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingHorizontal: spacing.md,
        rowGap: spacing.xl,
    },
    wordWrapper: {
        marginHorizontal: spacing.sm,
    },
    wordTouchable: {
        alignItems: 'center',
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
    },
    optionText: {
        fontSize: 38,
        fontWeight: '600',
        textAlign: 'center',
    },
    optionTextDisabled: {
        textDecorationLine: 'line-through',
    },
    pinyinText: {
        fontSize: 13,
        fontWeight: '500',
        color: colors.primary,
        textAlign: 'center',
        marginTop: 4,
    },
    pinyinDisabled: {
        color: '#D1D5DB',
    },

    // Footer
    footer: {
        padding: spacing.lg,
        paddingBottom: 40,
    },
    actionButton: {
        paddingVertical: 18,
        borderRadius: borderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        ...shadows.lg,
    },
    actionText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
});
