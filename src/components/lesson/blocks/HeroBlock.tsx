import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { HeroBlockContent } from '../../../types/lesson';
import { typography, spacing, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, withSpring, useAnimatedStyle, withDelay } from 'react-native-reanimated';
import { Sparkles } from 'lucide-react-native';
import { BlockFooter } from '../BlockFooter';

const { width } = Dimensions.get('window');

interface HeroBlockProps {
    data: HeroBlockContent;
    onNext: () => void;
}

export function HeroBlock({ data, onNext }: HeroBlockProps) {
    // Animation
    const scale = useSharedValue(0.9);

    useEffect(() => {
        scale.value = withDelay(100, withSpring(1, { damping: 12 }));
    }, []);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: scale.value,
    }));

    // Theme logic
    const isDark = data.theme === 'dark_mystery';
    const gradientColors = isDark
        ? ['#0F172A', '#1E293B', '#334155'] as const // Deep Slate
        : ['#4F46E5', '#818CF8', '#C7D2FE'] as const; // Indigo to soft blue

    const textColor = 'white';
    const subColor = isDark ? '#94A3B8' : '#E0E7FF';

    return (
        <View style={styles.container}>
            {/* Main Background Gradient */}
            <LinearGradient
                colors={gradientColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
            />

            {/* Decorative Background Circles (The "DNA") */}
            <View style={[styles.circle, styles.circle1, { borderColor: 'rgba(255,255,255,0.1)' }]} />
            <View style={[styles.circle, styles.circle2, { backgroundColor: 'rgba(255,255,255,0.05)' }]} />
            <View style={[styles.circle, styles.circle3, { backgroundColor: 'rgba(255,255,255,0.03)' }]} />

            <Animated.View style={[styles.content, animatedStyle]}>
                {/* Icon / Badge */}
                <View style={styles.iconBadge}>
                    <Sparkles size={32} color="white" />
                </View>

                <Text style={[styles.title, { color: textColor }]}>{data.title}</Text>
                <Text style={[styles.subtitle, { color: subColor }]}>{data.subtitle}</Text>
            </Animated.View>

            <BlockFooter onNext={onNext} nextLabel="Begin Lesson" showBack={false} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden',
        // No paddingTop - gradient fills entire area including status bar
        marginTop: -50, // Extend gradient above safe area to cover any white gap
        paddingTop: 50, // Compensate for the negative margin
    },
    content: {
        alignItems: 'center',
        padding: spacing.xl,
        width: '100%',
        zIndex: 10,
        marginBottom: 100, // Make space for footer
    },
    iconBadge: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xl,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
        ...shadows.lg,
    },
    title: {
        fontSize: 48,
        fontWeight: '900',
        textAlign: 'center',
        marginBottom: spacing.md,
        letterSpacing: -1,
        textShadowColor: 'rgba(0,0,0,0.3)',
        textShadowOffset: { width: 0, height: 4 },
        textShadowRadius: 10,
    },
    subtitle: {
        fontSize: 20,
        textAlign: 'center',
        maxWidth: 320,
        lineHeight: 28,
        fontWeight: '500',
    },
    // Decorative Circles
    circle: {
        position: 'absolute',
        borderRadius: 999,
    },
    circle1: {
        top: -100,
        right: -100,
        width: 400,
        height: 400,
        borderWidth: 2,
    },
    circle2: {
        bottom: -50,
        left: -100,
        width: 300,
        height: 300,
    },
    circle3: {
        top: '40%',
        left: '50%',
        width: 600,
        height: 600,
        transform: [{ translateX: -300 }, { translateY: -300 }],
    },
});

