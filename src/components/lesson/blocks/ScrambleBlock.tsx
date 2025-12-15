import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ScrambleBlockContent } from '../../../types/lesson';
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

interface ScrambleBlockProps {
    data: ScrambleBlockContent;
    onNext: (result?: BlockResult) => void;
}

interface WordItem {
    word: string;
    originalIndex: number;
}

export function ScrambleBlock({ data, onNext }: ScrambleBlockProps) {
    const [wordPool, setWordPool] = useState<WordItem[]>([]);
    const [usedIndices, setUsedIndices] = useState<Set<number>>(new Set());
    const [selectedWords, setSelectedWords] = useState<WordItem[]>([]);
    const [attempts, setAttempts] = useState(0);
    const [status, setStatus] = useState<'idle' | 'success' | 'error' | 'soft_fail'>('idle');
    const [shakeTrigger, setShakeTrigger] = useState(0);
    const startTime = React.useRef(Date.now());
    const { playCorrect, playWrong } = useLessonFeedback();
    const { showPinyin } = useLessonSettings();

    // Build pinyin lookup from enriched data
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
    const wordPoolSize = (data.segments || []).length;
    const correctWordCount = (data.correctOrder || []).length;
    const hasDistractors = wordPoolSize > correctWordCount;

    const handleCheck = () => {
        const currentSentence = selectedWords.map(w => w.word).join('');
        const targetSentence = correctSentence.replace(/\s/g, '');
        const durationMs = Date.now() - startTime.current;

        if (currentSentence === targetSentence) {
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
            return;
        }

        setTimeout(() => applyHint(), 800);
    };

    const applyHint = () => {
        let correctCount = 0;
        let currentStr = "";
        for (let i = 0; i < selectedWords.length; i++) {
            const word = selectedWords[i].word;
            if (correctSentence.startsWith(currentStr + word)) {
                currentStr += word;
                correctCount++;
            } else {
                break;
            }
        }

        const keptWords = selectedWords.slice(0, correctCount);
        const newUsed = new Set(keptWords.map(w => w.originalIndex));
        setUsedIndices(newUsed);
        setSelectedWords(keptWords);
        setStatus('idle');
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
                subtitle={hasDistractors ? "Some words don't belong!" : "Use all the words"}
                audioUrl={data.audioUrl}
            />

            {/* Main Content */}
            <View style={styles.mainContent}>
                {/* English Target */}
                <Text style={styles.englishText}>"{data.english}"</Text>

                {/* Selected Words Area - Clean text */}
                <View style={styles.selectedArea}>
                    {status === 'soft_fail' ? (
                        <View style={styles.softFailContainer}>
                            <AlertCircle size={28} color="#D97706" />
                            <Text style={styles.softFailTitle}>Almost!</Text>
                            <Text style={styles.correctText}>{correctSentence}</Text>
                        </View>
                    ) : selectedWords.length === 0 ? (
                        <Text style={styles.placeholderText}>Tap words below ↓</Text>
                    ) : (
                        <View style={styles.wordsRow}>
                            {selectedWords.map((item, index) => (
                                <SelectedWord
                                    key={`selected-${item.originalIndex}-${index}`}
                                    word={item.word}
                                    pinyin={pinyinLookup.get(item.word)}
                                    showPinyin={showPinyin}
                                    status={status}
                                    shakeTrigger={shakeTrigger}
                                    onPress={() => handleDeselect(item, index)}
                                />
                            ))}
                        </View>
                    )}
                </View>

                {/* Divider */}
                {status !== 'soft_fail' && status !== 'success' && (
                    <View style={styles.divider}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.dividerText}>choose from</Text>
                        <View style={styles.dividerLine} />
                    </View>
                )}

                {/* Word Pool - Clean text */}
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

            {/* Action Button */}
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

// Selected word - clean text style
function SelectedWord({ word, pinyin, showPinyin, status, shakeTrigger, onPress }: {
    word: string;
    pinyin?: string;
    showPinyin: boolean;
    status: string;
    shakeTrigger: number;
    onPress: () => void;
}) {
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

    const isError = status === 'error';
    const isSuccess = status === 'success';

    const getColor = () => {
        if (isError) return colors.error;
        if (isSuccess) return colors.success;
        return colors.primary;
    };

    return (
        <Animated.View style={[styles.wordWrapper, animatedStyle]}>
            <TouchableOpacity onPress={onPress} activeOpacity={0.6} style={styles.wordTouchable}>
                <Text style={[styles.selectedText, { color: getColor() }]}>
                    {word}
                </Text>
                <Text style={[
                    styles.pinyinText,
                    { color: getColor() },
                    !showPinyin && styles.pinyinHidden
                ]}>
                    {pinyin || ' '}
                </Text>
            </TouchableOpacity>
        </Animated.View>
    );
}

// Pool word - clean text style
function PoolWord({ word, pinyin, showPinyin, isUsed, index, onPress }: {
    word: string;
    pinyin?: string;
    showPinyin: boolean;
    isUsed: boolean;
    index: number;
    onPress: () => void;
}) {
    return (
        <Animated.View 
            entering={FadeIn.delay(index * 40)} 
            style={styles.wordWrapper}
        >
            <TouchableOpacity 
                onPress={onPress} 
                activeOpacity={isUsed ? 1 : 0.6}
                disabled={isUsed}
                style={styles.wordTouchable}
            >
                <Text style={[
                    styles.poolText,
                    isUsed && styles.poolTextUsed
                ]}>
                    {word}
                </Text>
                <Text style={[
                    styles.pinyinText,
                    isUsed && styles.pinyinUsed,
                    !showPinyin && styles.pinyinHidden
                ]}>
                    {pinyin || ' '}
                </Text>
            </TouchableOpacity>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing.lg,
        paddingTop: spacing.xxl * 1.5,
    },
    
    mainContent: {
        flex: 1,
        justifyContent: 'center',
    },

    englishText: {
        textAlign: 'center',
        fontSize: 22,
        fontWeight: '600',
        color: colors.textPrimary,
        marginBottom: spacing.xl,
        fontStyle: 'italic',
    },

    // Selected area
    selectedArea: {
        minHeight: 80,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.lg,
    },
    wordsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        rowGap: spacing.lg,
    },
    placeholderText: {
        color: '#94A3B8',
        fontSize: 16,
        fontWeight: '500',
    },

    // Word styling - clean text, no boxes
    wordWrapper: {
        marginHorizontal: spacing.xs,
    },
    wordTouchable: {
        alignItems: 'center',
        paddingVertical: spacing.xs,
        paddingHorizontal: spacing.sm,
    },
    selectedText: {
        fontSize: 28,
        fontWeight: '700',
        textAlign: 'center',
    },
    poolText: {
        fontSize: 28,
        fontWeight: '600',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    poolTextUsed: {
        color: '#D1D5DB',
    },
    pinyinText: {
        fontSize: 12,
        fontWeight: '500',
        color: colors.primary,
        textAlign: 'center',
        marginTop: 4,
    },
    pinyinUsed: {
        color: '#D1D5DB',
    },
    pinyinHidden: {
        opacity: 0,
    },

    // Divider
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: spacing.lg,
        paddingHorizontal: spacing.xl,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#E2E8F0',
    },
    dividerText: {
        marginHorizontal: spacing.md,
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 1,
    },

    // Pool
    poolContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        rowGap: spacing.lg,
    },

    // Soft fail
    softFailContainer: {
        alignItems: 'center',
        gap: spacing.sm,
    },
    softFailTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: '#D97706',
    },
    correctText: {
        fontSize: 26,
        fontWeight: '700',
        color: colors.success,
    },

    // Footer
    footer: {
        paddingBottom: spacing.lg,
    },
    actionButton: {
        paddingVertical: 16,
        borderRadius: borderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
        ...shadows.md,
    },
    actionText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
});
