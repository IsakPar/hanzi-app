import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { IntruderBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, withSequence, withTiming, useSharedValue } from 'react-native-reanimated';
import { Search, Check, ArrowRight } from 'lucide-react-native';
import { useLessonFeedback } from '../../../hooks/useLessonFeedback';
import { BlockHeader } from '../BlockHeader';
import { useLessonSettings } from '../../../context/LessonSettingsContext';

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
    targetVocabId?: string;
}

interface IntruderBlockProps {
    data: IntruderBlockContent;
    onNext: (result?: BlockResult) => void;
}

export function IntruderBlock({ data, onNext }: IntruderBlockProps) {
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
    const [shakeTrigger, setShakeTrigger] = useState(0);
    const [attempts, setAttempts] = useState(0);
    const startTime = React.useRef(Date.now());
    const { showPinyin } = useLessonSettings();
    const { playCorrect, playWrong } = useLessonFeedback();

    // Get segments with pinyin
    const segments = useMemo(() => {
        if (data.segmentsEnriched) {
            return data.segmentsEnriched;
        }
        return data.segments?.map(s => ({
            hanzi: s.text,
            pinyin: undefined,
            isIntruder: s.isIntruder,
        })) || [];
    }, [data]);

    const intruderIndex = segments.findIndex(s => s.isIntruder);

    const handleSelect = (index: number) => {
        if (status === 'success') return;
        setSelectedIndex(index);
        setStatus('idle');
    };

    const handleCheck = () => {
        if (selectedIndex === null) return;

        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        const durationMs = Date.now() - startTime.current;

        if (selectedIndex === intruderIndex) {
            playCorrect();
            setStatus('success');
            setTimeout(() => {
                onNext({ correct: true, durationMs, attempts: newAttempts });
            }, 800);
        } else {
            playWrong();
            setStatus('error');
            setShakeTrigger(prev => prev + 1);
            
            if (newAttempts >= 3) {
                setSelectedIndex(intruderIndex);
                setStatus('success');
                setTimeout(() => {
                    onNext({ correct: false, durationMs, attempts: newAttempts });
                }, 1500);
            } else {
                setTimeout(() => {
                    setSelectedIndex(null);
                    setStatus('idle');
                }, 800);
            }
        }
    };

    if (segments.length === 0) {
        return (
            <View style={styles.container}>
                <Text style={styles.loadingText}>Loading...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={Search}
                iconColor={colors.primary}
                title="Find the Intruder"
                subtitle="Tap the word that doesn't belong"
                audioUrl={data.audioUrl}
            />

            {/* Main content - centered */}
            <View style={styles.mainContent}>
                {/* Sentence as flowing text */}
                <View style={styles.sentenceContainer}>
                    {segments.map((segment, index) => (
                        <TappableWord
                            key={index}
                            hanzi={segment.hanzi}
                            pinyin={segment.pinyin}
                            showPinyin={showPinyin}
                            index={index}
                            isSelected={selectedIndex === index}
                            status={status}
                            shakeTrigger={shakeTrigger}
                            onPress={() => handleSelect(index)}
                        />
                    ))}
                </View>

                {/* Hint text */}
                <Text style={styles.hintText}>
                    {status === 'success' 
                        ? '✓ You found it!' 
                        : selectedIndex !== null 
                            ? 'Tap "Check" to confirm'
                            : 'One word doesn\'t fit'
                    }
                </Text>
            </View>

            {/* Action button */}
            <View style={styles.footer}>
                <TouchableOpacity
                    onPress={handleCheck}
                    activeOpacity={0.9}
                    disabled={selectedIndex === null || status === 'success'}
                >
                    <LinearGradient
                        colors={
                            status === 'success' ? [colors.success, '#047857'] :
                            selectedIndex === null ? ['#E2E8F0', '#CBD5E1'] :
                            [colors.primary, '#4338ca']
                        }
                        style={styles.actionButton}
                    >
                        <Text style={[
                            styles.buttonText,
                            selectedIndex === null && status !== 'success' && { color: '#94A3B8' }
                        ]}>
                            {status === 'success' ? 'Correct!' : 'Check Answer'}
                        </Text>
                        {status === 'success' ? (
                            <Check color="white" size={20} />
                        ) : (
                            <ArrowRight color={selectedIndex === null ? '#94A3B8' : 'white'} size={20} />
                        )}
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </View>
    );
}

function TappableWord({ hanzi, pinyin, showPinyin, index, isSelected, status, shakeTrigger, onPress }: {
    hanzi: string;
    pinyin?: string;
    showPinyin: boolean;
    index: number;
    isSelected: boolean;
    status: 'idle' | 'success' | 'error';
    shakeTrigger: number;
    onPress: () => void;
}) {
    const translateX = useSharedValue(0);

    React.useEffect(() => {
        if (isSelected && status === 'error') {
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

    const isSuccess = isSelected && status === 'success';
    const isError = isSelected && status === 'error';

    // Determine text color
    const getTextColor = () => {
        if (isSuccess) return colors.success;
        if (isError) return colors.error;
        if (isSelected) return colors.primary;
        return colors.textPrimary;
    };

    const getPinyinColor = () => {
        if (isSuccess) return colors.success;
        if (isError) return colors.error;
        if (isSelected) return colors.primary;
        return colors.textSecondary;
    };

    return (
        <Animated.View style={[styles.wordWrapper, animatedStyle]}>
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={0.6}
                disabled={status === 'success'}
                style={styles.wordTouchable}
            >
                {/* Hanzi */}
                <Text style={[
                    styles.hanziText,
                    { color: getTextColor() },
                    isSelected && styles.hanziSelected,
                ]}>
                    {hanzi}
                </Text>
                
                {/* Pinyin - always rendered for stable layout */}
                <Text style={[
                    styles.pinyinText,
                    { color: getPinyinColor() },
                    !showPinyin && styles.pinyinHidden,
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
        paddingTop: spacing.xxl * 1.5,
        paddingHorizontal: spacing.lg,
    },
    loadingText: {
        fontSize: 18,
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: spacing.xxl,
    },

    // Main content - centered
    mainContent: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },

    // Sentence container - flows naturally
    sentenceContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingHorizontal: spacing.md,
        marginBottom: spacing.xl,
        rowGap: spacing.xl, // Space between lines for pinyin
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
    pinyinText: {
        fontSize: 13,
        fontWeight: '500',
        textAlign: 'center',
        marginTop: 4,
    },
    pinyinHidden: {
        opacity: 0,
    },

    hintText: {
        fontSize: 14,
        color: colors.textSecondary,
        textAlign: 'center',
        fontWeight: '500',
    },

    // Footer
    footer: {
        paddingBottom: spacing.xl,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        borderRadius: borderRadius.full,
        gap: spacing.sm,
        ...shadows.md,
    },
    buttonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
});
