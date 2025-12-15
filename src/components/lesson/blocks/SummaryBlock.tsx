import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { SummaryBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withSpring,
    withDelay,
    withSequence,
    withTiming,
    FadeInDown
} from 'react-native-reanimated';
import { Star, Trophy, ArrowRight, CheckCircle } from 'lucide-react-native';

const { width } = Dimensions.get('window');

interface SummaryBlockProps {
    data: SummaryBlockContent;
    onNext: () => void;
}

export function SummaryBlock({ data, onNext }: SummaryBlockProps) {
    const scale = useSharedValue(0);
    const xpScale = useSharedValue(0);

    useEffect(() => {
        scale.value = withDelay(300, withSpring(1));
        xpScale.value = withDelay(600, withSpring(1, { damping: 12 }));
    }, []);

    const iconStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
    }));

    const xpStyle = useAnimatedStyle(() => ({
        transform: [{ scale: xpScale.value }],
    }));

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={['#4F46E5', '#4338ca', '#312E81']}
                style={StyleSheet.absoluteFill}
            />

            {/* Decorative Circles */}
            <View style={[styles.circle, styles.circle1]} />
            <View style={[styles.circle, styles.circle2]} />

            <View style={styles.content}>

                <Animated.View style={[styles.trophyContainer, iconStyle]}>
                    <Trophy size={64} color="#F59E0B" fill="#F59E0B" />
                </Animated.View>

                <Text style={styles.title}>Lesson Complete!</Text>
                <Text style={styles.subtitle}>You've repaired a memory.</Text>

                <Animated.View style={[styles.xpCard, xpStyle]}>
                    <Text style={styles.xpLabel}>XP EARNED</Text>
                    <Text style={styles.xpValue}>+{data.xpEarned}</Text>
                    <View style={styles.starsRow}>
                        <Star size={24} color="#F59E0B" fill="#F59E0B" />
                        <Star size={32} color="#F59E0B" fill="#F59E0B" style={{ marginBottom: 8 }} />
                        <Star size={24} color="#F59E0B" fill="#F59E0B" />
                    </View>
                </Animated.View>

                {/* Repaired Words */}
                <View style={styles.repairedContainer}>
                    <Text style={styles.repairedLabel}>Repaired Words</Text>
                    <View style={styles.badgesRow}>
                        {data.repairedWords.map((word, index) => (
                            <Animated.View
                                key={index}
                                entering={FadeInDown.delay(1000 + (index * 200)).springify()}
                                style={styles.wordBadge}
                            >
                                <CheckCircle size={16} color="#10B981" />
                                <Text style={styles.wordText}>{word.hanzi}</Text>
                            </Animated.View>
                        ))}
                    </View>
                </View>

            </View>

            <View style={styles.footer}>
                <TouchableOpacity onPress={onNext} activeOpacity={0.9}>
                    <View style={styles.finishButton}>
                        <Text style={styles.finishText}>Finish Lesson</Text>
                        <ArrowRight size={20} color={colors.primary} />
                    </View>
                </TouchableOpacity>
            </View>

        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: spacing.lg,
    },
    content: {
        alignItems: 'center',
        width: '100%',
        padding: spacing.xl,
        zIndex: 10,
    },
    trophyContainer: {
        marginBottom: spacing.xl,
        shadowColor: '#F59E0B',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
    },
    title: {
        fontSize: 36,
        fontWeight: '900',
        color: 'white',
        marginBottom: spacing.sm,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 18,
        color: '#E0E7FF',
        marginBottom: spacing.xxl,
        textAlign: 'center',
    },
    xpCard: {
        backgroundColor: 'white',
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        width: '100%',
        alignItems: 'center',
        marginBottom: spacing.xxl,
        ...shadows.lg,
    },
    xpLabel: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.textSecondary,
        letterSpacing: 1,
        marginBottom: spacing.xs,
    },
    xpValue: {
        fontSize: 64,
        fontWeight: '900',
        color: colors.primary,
        marginBottom: spacing.md,
    },
    starsRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: spacing.sm,
    },
    repairedContainer: {
        width: '100%',
        alignItems: 'center',
    },
    repairedLabel: {
        fontSize: 14,
        color: '#E0E7FF',
        marginBottom: spacing.md,
        textTransform: 'uppercase',
        letterSpacing: 1,
        fontWeight: '600',
    },
    badgesRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.md,
        justifyContent: 'center',
    },
    wordBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.1)',
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: borderRadius.full,
        gap: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    wordText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '600',
    },

    // Footer
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.xl,
        paddingBottom: 40,
    },
    finishButton: {
        backgroundColor: 'white',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 18,
        borderRadius: borderRadius.full,
        gap: spacing.sm,
        ...shadows.lg,
    },
    finishText: {
        color: colors.primary,
        fontSize: 18,
        fontWeight: '700',
    },

    // Decor
    circle: {
        position: 'absolute',
        borderRadius: 999,
    },
    circle1: {
        top: -100,
        right: -100,
        width: 400,
        height: 400,
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    circle2: {
        bottom: -50,
        left: -100,
        width: 300,
        height: 300,
        backgroundColor: 'rgba(255,255,255,0.03)',
    },
});
