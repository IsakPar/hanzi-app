import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { SpeakingBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows, typography } from '../../../theme';
import { Mic, MicOff, RefreshCw } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    withSpring,
    FadeIn
} from 'react-native-reanimated';

const { width } = Dimensions.get('window');

interface SpeakingBlockProps {
    data: SpeakingBlockContent;
    onNext: () => void;
}

export function SpeakingBlock({ data, onNext }: SpeakingBlockProps) {
    const [isRecording, setIsRecording] = useState(false);
    const [status, setStatus] = useState<'idle' | 'recording' | 'processing' | 'success' | 'error'>('idle');

    // Animation
    const pulseScale = useSharedValue(1);

    useEffect(() => {
        if (isRecording) {
            pulseScale.value = withRepeat(
                withTiming(1.2, { duration: 1000 }),
                -1,
                true
            );
        } else {
            pulseScale.value = withTiming(1);
        }
    }, [isRecording]);

    const pulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseScale.value }],
        opacity: isRecording ? 0.5 : 0,
    }));

    const handleMicPress = () => {
        if (status === 'success') {
            onNext();
            return;
        }

        if (isRecording) {
            // Stop recording
            setIsRecording(false);
            setStatus('processing');

            // Mock processing
            setTimeout(() => {
                setStatus('success');
            }, 1500);
        } else {
            // Start recording
            setIsRecording(true);
            setStatus('recording');
        }
    };

    return (
        <View style={styles.container}>

            <View style={styles.contentContainer}>
                <Text style={styles.instruction}>Read this sentence aloud</Text>

                <View style={styles.card}>
                    <Text style={styles.hanzi}>{data.referenceText}</Text>
                    <Text style={styles.pinyin}>{data.referencePinyin}</Text>
                    <View style={styles.divider} />
                    <Text style={styles.meaning}>{data.referenceMeaning}</Text>
                </View>

                {/* Feedback Area */}
                {status === 'processing' && (
                    <Animated.View entering={FadeIn} style={styles.feedbackContainer}>
                        <RefreshCw size={24} color={colors.textSecondary} style={styles.spinIcon} />
                        <Text style={styles.feedbackText}>Analyzing pronunciation...</Text>
                    </Animated.View>
                )}

                {status === 'success' && (
                    <Animated.View entering={FadeIn} style={styles.feedbackContainer}>
                        <Text style={[styles.feedbackText, { color: '#059669', fontWeight: '700' }]}>Perfect! 100% Match</Text>
                    </Animated.View>
                )}
            </View>

            {/* Mic Button Area */}
            <View style={styles.footer}>
                <View style={styles.micWrapper}>
                    {/* Pulse Effect */}
                    <Animated.View style={[styles.micPulse, pulseStyle]} />

                    <TouchableOpacity
                        onPress={handleMicPress}
                        activeOpacity={0.8}
                        style={styles.micButton}
                    >
                        <LinearGradient
                            colors={
                                status === 'success' ? ['#10B981', '#059669'] :
                                    isRecording ? ['#EF4444', '#DC2626'] :
                                        [colors.primary, '#4338ca']
                            }
                            style={styles.micGradient}
                        >
                            {status === 'success' ? (
                                <ArrowRightIcon />
                            ) : (
                                <Mic size={32} color="white" />
                            )}
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
                <Text style={styles.micLabel}>
                    {status === 'success' ? 'Continue' : isRecording ? 'Tap to Stop' : 'Tap to Speak'}
                </Text>
            </View>

        </View>
    );
}

// Helper icon component
const ArrowRightIcon = () => (
    // Simple arrow shape or import
    <View style={{ borderTopWidth: 2, borderRightWidth: 2, width: 12, height: 12, borderColor: 'white', transform: [{ rotate: '45deg' }] }} />
);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'space-between',
        paddingTop: spacing.lg,
    },
    contentContainer: {
        padding: spacing.xl,
        alignItems: 'center',
    },
    instruction: {
        fontSize: 16,
        color: colors.textSecondary,
        marginBottom: spacing.xl,
        textTransform: 'uppercase',
        letterSpacing: 1,
        fontWeight: '600',
    },
    card: {
        backgroundColor: 'white',
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        width: '100%',
        alignItems: 'center',
        ...shadows.md,
    },
    hanzi: {
        fontSize: 36,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: spacing.sm,
        textAlign: 'center',
    },
    pinyin: {
        fontSize: 18,
        color: colors.primary,
        fontWeight: '600',
        marginBottom: spacing.lg,
    },
    divider: {
        height: 1,
        width: '40%',
        backgroundColor: colors.border,
        marginBottom: spacing.lg,
    },
    meaning: {
        fontSize: 18,
        color: colors.textSecondary,
        textAlign: 'center',
    },
    feedbackContainer: {
        marginTop: spacing.xl,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    feedbackText: {
        fontSize: 16,
        color: colors.textSecondary,
    },
    spinIcon: {
        // In a real app, animate rotation
    },

    // Footer
    footer: {
        alignItems: 'center',
        paddingBottom: 60,
    },
    micWrapper: {
        width: 100,
        height: 100,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    micPulse: {
        position: 'absolute',
        width: 140,
        height: 140,
        borderRadius: 70,
        backgroundColor: '#E0E7FF',
    },
    micButton: {
        ...shadows.lg,
        borderRadius: 50,
    },
    micGradient: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 4,
        borderColor: 'white',
    },
    micLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.textSecondary,
    },
});
