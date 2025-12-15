/**
 * DragSentenceBlock - Clean text-flow style matching IntruderBlock
 * User taps words to build a sentence
 */

import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { DragSentenceBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, FadeIn } from 'react-native-reanimated';
import { ArrowRight, Shuffle, AlertCircle } from 'lucide-react-native';
import { BlockHeader } from '../BlockHeader';
import { useLessonFeedback } from '../../../hooks/useLessonFeedback';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
}

interface DragSentenceBlockProps {
    data: DragSentenceBlockContent;
    onNext: (result?: BlockResult) => void;
}

interface WordItem {
    word: string;
    originalIndex: number;
}

export function DragSentenceBlock({ data, onNext }: DragSentenceBlockProps) {
    const [wordPool, setWordPool] = useState<WordItem[]>([]);
    const [usedIndices, setUsedIndices] = useState<Set<number>>(new Set());
    const [selectedWords, setSelectedWords] = useState<WordItem[]>([]);
    const [attempts, setAttempts] = useState(0);
    const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'soft_fail'>('idle');
    const [shakeTrigger, setShakeTrigger] = useState(0);
    const startTime = React.useRef(Date.now());
    const { playCorrect, playWrong } = useLessonFeedback();
    const { showPinyin } = useLessonSettings();

    const pinyinLookup = useMemo(() => {
        const lookup = new Map<string, string>();
        if (data.segmentsEnriched) {
            data.segmentsEnriched.forEach(seg => {
                if (seg.pinyin) lookup.set(seg.hanzi, seg.pinyin);
            });
        }
        return lookup;
    }, [data.segmentsEnriched]);

    useEffect(() => {
        const options = data.segments || [];
        const shuffled = options
            .map((word, index) => ({ word, originalIndex: index }))
            .sort(() => Math.random() - 0.5);
        setWordPool(shuffled);
        setUsedIndices(new Set());
        setSelectedWords([]);
        startTime.current = Date.now();
    }, [data]);

    const correctSentence = (data.correctOrder || []).join('');
    const hasDistractors = (data.segments || []).length > (data.correctOrder || []).length;

    const handleCheck = () => {
        const currentSentence = selectedWords.map(w => w.word).join('');
        const durationMs = Date.now() - startTime.current;

        if (currentSentence === correctSentence) {
            playCorrect();
            setStatus('success');
            setTimeout(() => {
                onNext({ correct: true, durationMs, attempts: attempts + 1 });
            }, 800);
            return;
        }

        playWrong();
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setStatus('error');
        setShakeTrigger(prev => prev + 1);

        if (newAttempts >= 3) {
            setStatus('soft_fail');
        } else {
            setTimeout(() => setStatus('idle'), 800);
        }
    };

    const handleSelect = (item: WordItem) => {
        if (status === 'success' || status === 'soft_fail') return;
        if (usedIndices.has(item.originalIndex)) return;

        setUsedIndices(prev => new Set([...prev, item.originalIndex]));
        setSelectedWords(prev => [...prev, item]);
        setStatus('idle');
    };

    const handleDeselect = (item: WordItem, index: number) => {
        if (status === 'success' || status === 'soft_fail') return;

        const newSelected = [...selectedWords];
        newSelected.splice(index, 1);
        setSelectedWords(newSelected);

        const newUsed = new Set(usedIndices);
        newUsed.delete(item.originalIndex);
        setUsedIndices(newUsed);
        setStatus('idle');
    };

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={Shuffle}
                iconColor={colors.primary}
                title="Build the Sentence"
                subtitle={hasDistractors ? "Some words don't belong" : "Use all the words"}
                audioUrl={data.audioUrl}
            />

            {/* Main content - centered */}
            <View style={styles.mainContent}>
                {/* English prompt */}
                <Text style={styles.englishText}>"{data.english}"</Text>

                {/* Selected words - flowing text */}
                <View style={styles.sentenceContainer}>
                    {status === 'soft_fail' ? (
                        <View style={styles.softFailContainer}>
                            <AlertCircle size={24} color="#D97706" />
                            <Text style={styles.softFailTitle}>Almost!</Text>
                            <Text style={styles.correctText}>{correctSentence}</Text>
                        </View>
                    ) : selectedWords.length === 0 ? (
                        <Text style={styles.placeholderText}>Tap words below to build</Text>
                    ) : (
                        selectedWords.map((item, index) => (
                            <SelectedWord
                                key={`selected-${item.originalIndex}-${index}`}
                                word={item.word}
                                pinyin={pinyinLookup.get(item.word)}
                                showPinyin={showPinyin}
                                status={status}
                                shakeTrigger={shakeTrigger}
                                onPress={() => handleDeselect(item, index)}
                            />
                        ))
                    )}
                </View>

                {/* Word pool - flowing text */}
                {status !== 'soft_fail' && status !== 'success' && (
                    <View style={styles.poolContainer}>
                        {wordPool.map((item, index) => {
                            const isUsed = usedIndices.has(item.originalIndex);
                            return (
                                <PoolWord
                                    key={`pool-${item.originalIndex}`}
                                    word={item.word}
                                    pinyin={pinyinLookup.get(item.word)}
                                    showPinyin={showPinyin}
                                    isUsed={isUsed}
                                    index={index}
                                    onPress={() => handleSelect(item)}
                                />
                            );
                        })}
                    </View>
                )}
            </View>

            {/* Footer */}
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
                ) : (
                    <TouchableOpacity
                        onPress={handleCheck}
                        activeOpacity={0.9}
                        disabled={selectedWords.length === 0}
                    >
                        <LinearGradient
                            colors={selectedWords.length === 0 ? ['#E2E8F0', '#CBD5E1'] : [colors.primary, '#4338ca']}
                            style={styles.actionButton}
                        >
                            <Text style={[styles.actionText, selectedWords.length === 0 && { color: '#94A3B8' }]}>
                                Check Answer
                            </Text>
                        </LinearGradient>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

function SelectedWord({ word, pinyin, showPinyin, status, shakeTrigger, onPress }: any) {
    const translateX = useSharedValue(0);

    useEffect(() => {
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

    const getColor = () => {
        if (status === 'error') return colors.error;
        if (status === 'success') return colors.success;
        return colors.primary;
    };

    return (
        <Animated.View style={[styles.wordWrapper, animatedStyle]}>
            <TouchableOpacity onPress={onPress} activeOpacity={0.6} style={styles.wordTouchable}>
                <Text style={[styles.hanziText, { color: getColor() }, styles.hanziSelected]}>{word}</Text>
                <Text style={[styles.pinyinText, { color: getColor(), opacity: showPinyin ? 1 : 0 }]}>
                    {pinyin || ' '}
                </Text>
            </TouchableOpacity>
        </Animated.View>
    );
}

function PoolWord({ word, pinyin, showPinyin, isUsed, index, onPress }: any) {
    return (
        <Animated.View entering={FadeIn.delay(index * 40)} style={styles.wordWrapper}>
            <TouchableOpacity 
                onPress={onPress} 
                activeOpacity={isUsed ? 1 : 0.6}
                disabled={isUsed}
                style={styles.wordTouchable}
            >
                <Text style={[styles.hanziText, styles.poolText, isUsed && styles.poolTextUsed]}>{word}</Text>
                <Text style={[styles.pinyinText, isUsed && styles.pinyinUsed, { opacity: showPinyin ? 1 : 0 }]}>
                    {pinyin || ' '}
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

    // English prompt
    englishText: {
        fontSize: 18,
        fontWeight: '500',
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: spacing.xl,
        fontStyle: 'italic',
    },

    // Selected sentence - flows naturally
    sentenceContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingHorizontal: spacing.md,
        marginBottom: spacing.xxl,
        rowGap: spacing.xl,
        minHeight: 80,
    },

    // Word pool - flows naturally
    poolContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingHorizontal: spacing.md,
        rowGap: spacing.xl,
    },

    // Each word wrapper
    wordWrapper: {
        marginHorizontal: spacing.xs,
    },
    wordTouchable: {
        alignItems: 'center',
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.xs,
    },

    // Text styles - clean, no boxes
    hanziText: {
        fontSize: 38,
        fontWeight: '600',
        textAlign: 'center',
    },
    hanziSelected: {
        textDecorationLine: 'underline',
        textDecorationStyle: 'solid',
    },
    poolText: {
        color: colors.textPrimary,
    },
    poolTextUsed: {
        color: '#D1D5DB',
    },
    pinyinText: {
        fontSize: 13,
        fontWeight: '500',
        color: colors.primary,
        textAlign: 'center',
        marginTop: 4,
    },
    pinyinUsed: {
        color: '#D1D5DB',
    },

    // Placeholder
    placeholderText: {
        color: '#94A3B8',
        fontSize: 16,
        fontWeight: '500',
    },

    // Soft fail
    softFailContainer: {
        alignItems: 'center',
        gap: spacing.sm,
    },
    softFailTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: '#D97706',
    },
    correctText: {
        fontSize: 28,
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
