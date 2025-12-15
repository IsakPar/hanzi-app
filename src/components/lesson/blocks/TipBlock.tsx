/**
 * TipBlock - Independent component for tips and hints
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TipBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { Lightbulb } from 'lucide-react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { BlockHeader } from '../BlockHeader';
import { BlockFooter } from '../BlockFooter';

interface TipBlockProps {
    data: TipBlockContent;
    onNext: () => void;
    onBack?: () => void;
}

export function TipBlock({ data, onNext, onBack }: TipBlockProps) {
    return (
        <View style={styles.container}>
            <BlockHeader 
                icon={Lightbulb} 
                iconColor="#F59E0B" 
                title={data.title || 'Tip'} 
                subtitle="Quick insight" 
            />

            <View style={styles.mainContent}>
                {/* Main tip card - same structure as ExplainBlock */}
                <Animated.View entering={FadeInDown.springify()} style={styles.card}>
                    <Text style={styles.content}>{data.content}</Text>
                </Animated.View>
            </View>

            <BlockFooter onNext={onNext} onBack={onBack} nextLabel="Got it!" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.xxl * 1.5,
    },
    mainContent: {
        flex: 1,
        padding: spacing.lg,
        marginTop: spacing.md,
    },
    card: {
        backgroundColor: 'white',
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        ...shadows.sm,
    },
    content: {
        fontSize: 18,
        lineHeight: 28,
        color: colors.textPrimary,
    },
});


