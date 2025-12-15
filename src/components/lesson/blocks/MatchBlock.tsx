import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { MatchBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, useAnimatedStyle, withSpring, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { Link2 } from 'lucide-react-native';
import { BlockHeader } from '../BlockHeader';
import { useLessonFeedback } from '../../../hooks/useLessonFeedback';

const { width } = Dimensions.get('window');
const GAP = spacing.md;
const TILE_WIDTH = (width - (spacing.lg * 2) - GAP) / 2;

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts?: number;
}

interface MatchBlockProps {
    data: MatchBlockContent;
    onNext: (result?: BlockResult) => void;
}

type MatchItem = {
    id: string;
    text: string;
    pairId: string;
    type: 'left' | 'right';
};

export function MatchBlock({ data, onNext }: MatchBlockProps) {
    const [leftItems, setLeftItems] = useState<MatchItem[]>([]);
    const [rightItems, setRightItems] = useState<MatchItem[]>([]);

    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [matchedIds, setMatchedIds] = useState<string[]>([]);
    const [errorIds, setErrorIds] = useState<string[]>([]);
    const [errorCount, setErrorCount] = useState(0);
    const startTime = React.useRef(Date.now());
    const { playCorrect, playWrong, playSelect } = useLessonFeedback();

    useEffect(() => {
        // Initialize items - Left (English/Source) fixed, Right (Chinese/Target) shuffled
        const lefts = data.pairs.map(p => ({ id: `l_${p.id}`, text: p.left, pairId: p.id, type: 'left' as const }));
        const rights = data.pairs.map(p => ({ id: `r_${p.id}`, text: p.right, pairId: p.id, type: 'right' as const }));

        // Shuffle ONLY right items
        const shuffledRights = [...rights].sort(() => Math.random() - 0.5);

        setLeftItems(lefts);
        setRightItems(shuffledRights);
        startTime.current = Date.now();
    }, [data]);

    useEffect(() => {
        if (matchedIds.length > 0 && matchedIds.length === (leftItems.length + rightItems.length)) {
            const durationMs = Date.now() - startTime.current;
            setTimeout(() => {
                onNext({
                    correct: errorCount === 0,
                    durationMs,
                    attempts: errorCount + 1, // 1 = perfect, higher = more mistakes
                });
            }, 1500);
        }
    }, [matchedIds, errorCount]);

    const handlePress = (item: MatchItem) => {
        if (matchedIds.includes(item.id)) return;

        // If clicking same item, deselect
        if (selectedId === item.id) {
            setSelectedId(null);
            return;
        }

        if (!selectedId) {
            playSelect();
            setSelectedId(item.id);
            setErrorIds([]);
        } else {
            // Check match
            const allItems = [...leftItems, ...rightItems];
            const selectedItem = allItems.find(i => i.id === selectedId);

            if (!selectedItem) return;

            // Prevent matching same side (e.g. left to left)
            if (selectedItem.type === item.type) {
                playSelect();
                setSelectedId(item.id); // Switch selection
                return;
            }

            if (selectedItem.pairId === item.pairId) {
                // Match!
                playCorrect();
                setMatchedIds(prev => [...prev, selectedId, item.id]);
                setSelectedId(null);
            } else {
                // Error
                playWrong();
                setErrorCount(prev => prev + 1);
                setErrorIds([selectedId, item.id]);
                setSelectedId(null);
                setTimeout(() => setErrorIds([]), 800);
            }
        }
    };

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={Link2}
                iconColor={colors.primary}
                title="Match the Pairs"
                subtitle="Connect matching words"
            />

            <View style={styles.columnsContainer}>
                {/* Left Column */}
                <View style={styles.column}>
                    {leftItems.map((item) => (
                        <Tile
                            key={item.id}
                            item={item}
                            isSelected={selectedId === item.id}
                            isMatched={matchedIds.includes(item.id)}
                            isError={errorIds.includes(item.id)}
                            onPress={() => handlePress(item)}
                        />
                    ))}
                </View>

                {/* Right Column */}
                <View style={styles.column}>
                    {rightItems.map((item) => (
                        <Tile
                            key={item.id}
                            item={item}
                            isSelected={selectedId === item.id}
                            isMatched={matchedIds.includes(item.id)}
                            isError={errorIds.includes(item.id)}
                            onPress={() => handlePress(item)}
                        />
                    ))}
                </View>
            </View>
        </View>
    );
}

function Tile({ item, isSelected, isMatched, isError, onPress }: any) {
    const scale = useSharedValue(1);

    useEffect(() => {
        if (isSelected) {
            scale.value = withSpring(1.05);
        } else {
            scale.value = withSpring(1);
        }
    }, [isSelected]);

    useEffect(() => {
        if (isError) {
            scale.value = withSequence(
                withTiming(1.1, { duration: 50 }),
                withTiming(0.9, { duration: 50 }),
                withTiming(1.1, { duration: 50 }),
                withTiming(1, { duration: 50 })
            );
        }
    }, [isError]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: isMatched ? 0.6 : 1, // Fade slightly when matched
    }));

    // Colors
    let bgColors = ['white', 'white'];
    let textColor = colors.textPrimary;

    if (isMatched) {
        bgColors = [colors.successLight, '#BBF7D0']; // Green 100/200
        textColor = '#15803D'; // Green 700
    } else if (isSelected) {
        bgColors = [colors.primary, '#4338ca'];
        textColor = 'white';
    } else if (isError) {
        bgColors = [colors.error, colors.error];
        textColor = 'white';
    }

    return (
        <Animated.View entering={FadeIn} style={[styles.tileWrapper, animatedStyle]}>
            <TouchableOpacity
                onPress={onPress}
                activeOpacity={0.9}
                style={styles.touchable}
                disabled={isMatched}
            >
                <LinearGradient
                    colors={bgColors}
                    style={styles.tileGradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <Text style={[styles.tileText, { color: textColor }]}>{item.text}</Text>
                </LinearGradient>

                {/* 3D Bottom Edge (Hide if matched or selected to look flat/pressed) */}
                {!isSelected && !isError && !isMatched && (
                    <View style={styles.tileEdge} />
                )}
            </TouchableOpacity>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: spacing.lg,
        paddingTop: spacing.lg,
    },
    title: {
        fontSize: 24,
        fontWeight: '800',
        color: colors.textPrimary,
        textAlign: 'center',
        marginBottom: spacing.xl,
    },
    columnsContainer: {
        flexDirection: 'row',
        gap: GAP,
        justifyContent: 'center',
    },
    column: {
        flex: 1,
        gap: spacing.md,
    },
    tileWrapper: {
        height: 80,
        width: '100%',
    },
    touchable: {
        flex: 1,
    },
    tileGradient: {
        flex: 1,
        borderRadius: borderRadius.lg,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.sm,
        zIndex: 10,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
    },
    tileEdge: {
        position: 'absolute',
        bottom: -4,
        left: 0,
        right: 0,
        height: 20,
        backgroundColor: '#CBD5E1', // Slate 300
        borderRadius: borderRadius.lg,
        zIndex: 0,
    },
    tileText: {
        fontSize: 18,
        fontWeight: '600',
        textAlign: 'center',
    },
});
