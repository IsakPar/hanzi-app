/**
 * BuildSentenceBlock - Fill in the blank style (clean text-flow)
 * 
 * Displays a sentence with a blank: 她是[___]
 * User taps an option to select, then presses Check Answer
 */

import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { BuildSentenceBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ArrowRight, PenTool, AlertCircle, Check } from 'lucide-react-native';
import { BlockHeader } from '../BlockHeader';
import { useLessonFeedback } from '../../../hooks/useLessonFeedback';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
}

interface BuildSentenceBlockProps {
    data: BuildSentenceBlockContent;
    onNext: (result?: BlockResult) => void;
}

export function BuildSentenceBlock({ data, onNext }: BuildSentenceBlockProps) {
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'soft_fail'>('idle');
    const [attempts, setAttempts] = useState(0);
    const [disabledOptions, setDisabledOptions] = useState<Set<string>>(new Set());
    const startTime = React.useRef(Date.now());
    const { playCorrect, playWrong } = useLessonFeedback();
    const { showPinyin } = useLessonSettings();

    // Build pinyin lookup from enriched data
    const pinyinLookup = useMemo(() => {
        const lookup = new Map<string, string>();
        if (data.optionsEnriched) {
            data.optionsEnriched.forEach(opt => {
                if (opt.pinyin) lookup.set(opt.hanzi, opt.pinyin);
            });
        }
        return lookup;
    }, [data.optionsEnriched]);

    const handleSelect = (option: string) => {
        if (status === 'success' || status === 'soft_fail') return;
        if (disabledOptions.has(option)) return;
        
        // Just select, don't check yet
        setSelectedOption(option);
        setStatus('idle');
    };

    const handleCheck = () => {
        if (!selectedOption) return;
        
        const durationMs = Date.now() - startTime.current;

        if (selectedOption === data.correctAnswer) {
            playCorrect();
            setStatus('success');
            setTimeout(() => {
                onNext({ correct: true, durationMs, attempts: attempts + 1 });
            }, 800);
        } else {
            playWrong();
            const newAttempts = attempts + 1;
            setAttempts(newAttempts);
            setStatus('error');

            if (newAttempts >= 3) {
                setStatus('soft_fail');
                setSelectedOption(data.correctAnswer);
            } else {
                setDisabledOptions(prev => new Set([...prev, selectedOption]));
                setTimeout(() => {
                    setSelectedOption(null);
                    setStatus('idle');
                }, 800);
            }
        }
    };

    const getBlankColor = () => {
        if (status === 'success') return colors.success;
        if (status === 'error') return colors.error;
        if (selectedOption) return colors.primary;
        return '#94A3B8';
    };

    const sentenceParts = data.sentenceParts || ['', ''];

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={PenTool}
                iconColor={colors.primary}
                title="Complete the Sentence"
                subtitle="Tap the word that fits"
                audioUrl={data.audioUrl}
            />

            {/* Main content */}
            <View style={styles.mainContent}>
                {/* Sentence with blank - moved up */}
                <View style={styles.sentenceContainer}>
                    {status === 'soft_fail' ? (
                        <View style={styles.softFailContainer}>
                            <AlertCircle size={24} color="#D97706" />
                            <Text style={styles.softFailTitle}>The answer was:</Text>
                            <Text style={styles.correctSentence}>
                                {sentenceParts[0]}{data.correctAnswer}{sentenceParts[1] || ''}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.sentenceFlow}>
                            {sentenceParts.map((part, index) => (
                                <React.Fragment key={index}>
                                    {/* Sentence part - larger, bolder */}
                                    {part && (
                                        <View style={styles.wordColumn}>
                                            <Text style={styles.sentenceHanzi}>{part}</Text>
                                            <Text style={[styles.sentencePinyin, { opacity: showPinyin ? 1 : 0 }]}>
                                                {data.sentencePartsEnriched?.[index]?.pinyin || ' '}
                                            </Text>
                                        </View>
                                    )}
                                    
                                    {/* Blank slot */}
                                    {index < sentenceParts.length - 1 && (
                                        <TouchableOpacity
                                            style={styles.blankSlot}
                                            onPress={() => selectedOption && status === 'idle' && setSelectedOption(null)}
                                            activeOpacity={selectedOption ? 0.7 : 1}
                                        >
                                            <View style={styles.wordColumn}>
                                                <Text style={[
                                                    styles.sentenceHanzi, 
                                                    { color: getBlankColor() },
                                                    selectedOption && styles.hanziSelected
                                                ]}>
                                                    {selectedOption || '___'}
                                                </Text>
                                                <Text style={[
                                                    styles.sentencePinyin, 
                                                    { color: getBlankColor(), opacity: showPinyin && selectedOption ? 1 : 0 }
                                                ]}>
                                                    {selectedOption ? (pinyinLookup.get(selectedOption) || ' ') : ' '}
                                                </Text>
                                            </View>
                                        </TouchableOpacity>
                                    )}
                                </React.Fragment>
                            ))}
                        </View>
                    )}
                </View>

                {/* Divider */}
                {status !== 'soft_fail' && status !== 'success' && (
                    <View style={styles.divider} />
                )}

                {/* Options - smaller, more compact, different style */}
                {status !== 'soft_fail' && status !== 'success' && (
                    <View style={styles.optionsContainer}>
                        {(data.options || []).map((option, index) => {
                            const isDisabled = disabledOptions.has(option);
                            const isSelected = selectedOption === option;
                            
                            return (
                                <Animated.View
                                    key={option}
                                    entering={FadeIn.delay(index * 50)}
                                    style={styles.optionWrapper}
                                >
                                    <TouchableOpacity
                                        style={[
                                            styles.optionTouchable,
                                            isSelected && styles.optionSelected,
                                            isDisabled && styles.optionDisabledBg,
                                        ]}
                                        onPress={() => handleSelect(option)}
                                        disabled={isDisabled}
                                        activeOpacity={0.6}
                                    >
                                        <Text style={[
                                            styles.optionText,
                                            isSelected && styles.optionTextSelected,
                                            isDisabled && styles.optionTextDisabled,
                                        ]}>
                                            {option}
                                        </Text>
                                        <Text style={[
                                            styles.optionPinyin,
                                            isSelected && styles.optionPinyinSelected,
                                            isDisabled && styles.optionPinyinDisabled,
                                            { opacity: showPinyin ? 1 : 0 }
                                        ]}>
                                            {pinyinLookup.get(option) || ' '}
                                        </Text>
                                    </TouchableOpacity>
                                </Animated.View>
                            );
                        })}
                    </View>
                )}
            </View>

            {/* Footer with Check Answer button */}
            <View style={styles.footer}>
                {status === 'soft_fail' ? (
                    <TouchableOpacity
                        onPress={() => {
                            const durationMs = Date.now() - startTime.current;
                            onNext({ correct: false, durationMs, attempts });
                        }}
                        activeOpacity={0.9}
                    >
                        <LinearGradient colors={['#F59E0B', '#D97706']} style={styles.actionButton}>
                            <Text style={styles.actionText}>Continue</Text>
                            <ArrowRight color="white" size={20} />
                        </LinearGradient>
                    </TouchableOpacity>
                ) : status === 'success' ? null : (
                    <TouchableOpacity
                        onPress={handleCheck}
                        activeOpacity={0.9}
                        disabled={!selectedOption}
                    >
                        <LinearGradient 
                            colors={selectedOption ? [colors.primary, '#7C3AED'] : ['#94A3B8', '#64748B']} 
                            style={styles.actionButton}
                        >
                            <Check color="white" size={20} />
                            <Text style={styles.actionText}>Check Answer</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.xxl * 1.5,
        paddingHorizontal: spacing.lg,
    },

    mainContent: {
        flex: 1,
        paddingTop: spacing.xxl * 2,
    },

    // Sentence area - moved up, prominent
    sentenceContainer: {
        alignItems: 'center',
        marginBottom: spacing.xl,
    },

    sentenceFlow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: spacing.xs,
    },

    wordColumn: {
        alignItems: 'center',
    },

    // Sentence text - large and bold
    sentenceHanzi: {
        fontSize: 42,
        fontWeight: '700',
        color: colors.textPrimary,
        textAlign: 'center',
    },

    hanziSelected: {
        textDecorationLine: 'underline',
        textDecorationStyle: 'solid',
    },

    sentencePinyin: {
        fontSize: 14,
        fontWeight: '500',
        color: colors.primary,
        textAlign: 'center',
        marginTop: 4,
        minHeight: 18,
    },

    blankSlot: {
        paddingHorizontal: spacing.xs,
        minWidth: 50,
    },

    // Divider between sentence and options
    divider: {
        height: 1,
        backgroundColor: colors.border,
        marginHorizontal: spacing.xxl,
        marginBottom: spacing.xl,
    },

    // Options - smaller, more compact, pill-like
    optionsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: spacing.sm,
        paddingHorizontal: spacing.sm,
    },

    optionWrapper: {
        // No extra margin needed
    },

    optionTouchable: {
        alignItems: 'center',
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
    },

    optionSelected: {
        // No background, just text style change
    },

    optionDisabledBg: {
        // No background, just text style change
    },

    optionText: {
        fontSize: 28,
        fontWeight: '600',
        color: colors.textSecondary,
        textAlign: 'center',
    },

    optionTextSelected: {
        color: colors.primary,
        fontWeight: '700',
        textDecorationLine: 'underline',
    },

    optionTextDisabled: {
        color: '#D1D5DB',
        textDecorationLine: 'line-through',
    },

    optionPinyin: {
        fontSize: 12,
        fontWeight: '500',
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: 2,
        minHeight: 16,
    },

    optionPinyinSelected: {
        color: colors.primary,
    },

    optionPinyinDisabled: {
        color: '#D1D5DB',
    },

    // Soft fail
    softFailContainer: {
        alignItems: 'center',
        gap: spacing.sm,
    },

    softFailTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#D97706',
    },

    correctSentence: {
        fontSize: 32,
        fontWeight: '700',
        color: colors.success,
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
