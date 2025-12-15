import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { colors, spacing, borderRadius, shadows } from '../../theme';
import { ArrowRight, ArrowLeft } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface BlockFooterProps {
    onNext: () => void;
    onBack?: () => void;
    nextLabel?: string;
    showBack?: boolean;
}

export function BlockFooter({ onNext, onBack, nextLabel = "Continue", showBack = true }: BlockFooterProps) {
    return (
        <View style={styles.footer}>
            <View style={styles.buttonRow}>
                {showBack && onBack && (
                    <TouchableOpacity onPress={onBack} style={styles.backButton} activeOpacity={0.7}>
                        <ArrowLeft size={24} color={colors.textSecondary} />
                    </TouchableOpacity>
                )}
                <TouchableOpacity onPress={onNext} activeOpacity={0.9} style={styles.continueWrapper}>
                    <LinearGradient
                        colors={[colors.primary, '#4338ca'] as const}
                        style={styles.continueButton}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                    >
                        <Text style={styles.continueText}>{nextLabel}</Text>
                        <ArrowRight size={20} color="white" />
                    </LinearGradient>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    footer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: spacing.lg,
        paddingBottom: 40,
        // Gradient fade could be added here if needed, but simple transparent/absolute is fine
    },
    buttonRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    backButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        ...shadows.sm,
        borderWidth: 1,
        borderColor: colors.border,
    },
    continueWrapper: {
        flex: 1,
    },
    continueButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 18,
        borderRadius: borderRadius.full,
        gap: spacing.sm,
        ...shadows.lg,
    },
    continueText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
});

