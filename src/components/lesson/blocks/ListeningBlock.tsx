import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { ListeningBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { Play, Pause, Check, X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    withSequence,
    FadeInDown,
    withSpring,
    interpolate
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');

interface ListeningBlockProps {
    data: ListeningBlockContent;
    onNext: (result?: { correct: boolean; durationMs: number; attempts?: number }) => void;
}

export function ListeningBlock({ data, onNext }: ListeningBlockProps) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
    const [attempts, setAttempts] = useState(0);
    const startTimeRef = React.useRef(Date.now());

    // Animation Values
    const rippleScale = useSharedValue(1);
    const rippleOpacity = useSharedValue(0);

    useEffect(() => {
        if (isPlaying) {
            rippleScale.value = 1;
            rippleOpacity.value = 0.6;

            rippleScale.value = withRepeat(
                withTiming(2, { duration: 1500 }),
                -1,
                false
            );
            rippleOpacity.value = withRepeat(
                withTiming(0, { duration: 1500 }),
                -1,
                false
            );
        } else {
            rippleScale.value = withTiming(1);
            rippleOpacity.value = withTiming(0);
        }
    }, [isPlaying]);

    const rippleStyle = useAnimatedStyle(() => ({
        transform: [{ scale: rippleScale.value }],
        opacity: rippleOpacity.value,
    }));

    const handlePlay = () => {
        setIsPlaying(!isPlaying);
        // TODO: Implement actual audio playback
        if (!isPlaying) {
            setTimeout(() => setIsPlaying(false), 3000); // Mock finish
        }
    };

    const handleSelect = (option: string) => {
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setSelectedOption(option);
        const correct = option === data.correctOption;
        setIsCorrect(correct);

        if (correct) {
            const durationMs = Date.now() - startTimeRef.current;
            setTimeout(() => onNext({ correct: true, durationMs, attempts: newAttempts }), 1000);
        } else {
            // Allow retry after wrong answer
            setTimeout(() => {
                setSelectedOption(null);
                setIsCorrect(null);
            }, 800);
        }
    };

    return (
        <View style={styles.container}>

            {/* Audio Visualization Area */}
            <View style={styles.audioArea}>
                <View style={styles.rippleContainer}>
                    <Animated.View style={[styles.ripple, rippleStyle]} />
                    <Animated.View style={[styles.ripple, rippleStyle, { animationDelay: '500ms' }]} />

                    <TouchableOpacity
                        style={styles.playButton}
                        onPress={handlePlay}
                        activeOpacity={0.9}
                    >
                        <LinearGradient
                            colors={isPlaying ? ['#F472B6', '#DB2777'] : [colors.primary, '#4338ca']}
                            style={styles.playGradient}
                        >
                            {isPlaying ? (
                                <Pause size={40} color="white" fill="white" />
                            ) : (
                                <Play size={40} color="white" fill="white" style={{ marginLeft: 4 }} />
                            )}
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
                <Text style={styles.instruction}>Listen and select the correct meaning</Text>
            </View>

            {/* Options Area */}
            <View style={styles.optionsContainer}>
                {(data.options || []).map((option, index) => {
                    const isSelected = selectedOption === option;
                    const isCorrectOption = option === data.correctOption;

                    // Determine state colors
                    let borderColors = ['transparent', 'transparent'];
                    let bgColors = ['white', 'white'];
                    let textColor = colors.textPrimary;

                    if (isSelected) {
                        if (isCorrect) {
                            bgColors = ['#10B981', '#059669']; // Green
                            textColor = 'white';
                        } else {
                            bgColors = ['#EF4444', '#DC2626']; // Red
                            textColor = 'white';
                        }
                    }

                    return (
                        <Animated.View
                            key={index}
                            entering={FadeInDown.delay(index * 100).springify()}
                            style={styles.optionWrapper}
                        >
                            <TouchableOpacity
                                onPress={() => handleSelect(option)}
                                activeOpacity={0.9}
                                disabled={!!selectedOption}
                            >
                                <LinearGradient
                                    colors={bgColors}
                                    style={styles.optionCard}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                >
                                    <Text style={[styles.optionText, { color: textColor }]}>{option}</Text>

                                    {isSelected && (
                                        <View style={styles.iconBadge}>
                                            {isCorrect ? <Check size={20} color="#059669" /> : <X size={20} color="#DC2626" />}
                                        </View>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>
                        </Animated.View>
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
        paddingTop: spacing.lg,
    },
    audioArea: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xl,
    },
    rippleContainer: {
        width: 200,
        height: 200,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xl,
    },
    ripple: {
        position: 'absolute',
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: 'rgba(79, 70, 229, 0.2)', // Primary with opacity
        borderWidth: 1,
        borderColor: 'rgba(79, 70, 229, 0.3)',
    },
    playButton: {
        ...shadows.lg,
        borderRadius: 60,
    },
    playGradient: {
        width: 100,
        height: 100,
        borderRadius: 50,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 4,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    instruction: {
        fontSize: 18,
        color: colors.textSecondary,
        textAlign: 'center',
        fontWeight: '500',
    },
    optionsContainer: {
        gap: spacing.md,
        paddingBottom: 40,
    },
    optionWrapper: {
        width: '100%',
        ...shadows.sm,
        borderRadius: borderRadius.xl,
        backgroundColor: 'white', // For shadow
    },
    optionCard: {
        padding: spacing.lg,
        borderRadius: borderRadius.xl,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 70,
    },
    optionText: {
        fontSize: 18,
        fontWeight: '600',
    },
    iconBadge: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
    },
});
