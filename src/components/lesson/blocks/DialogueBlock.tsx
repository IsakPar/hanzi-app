/**
 * DialogueBlock - Independent component for dialogue exercises
 * Shows speaker exchanges - tap to see translation and hear audio
 * Supports full dialogue playback with highlighted current line
 */

import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Pressable } from 'react-native';
import { DialogueBlockContent, DialogueExchange } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { ArrowRight, MessageCircle, X, Play, Pause } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { BlockHeader } from '../BlockHeader';
import { useLessonSettings } from '../../../context/LessonSettingsContext';
import { Audio, AVPlaybackStatus } from 'expo-av';
import { SentenceRubyText } from '../RubyText';

interface DialogueBlockProps {
    data: DialogueBlockContent;
    onNext: (result?: { correct: boolean; durationMs: number }) => void;
}

export function DialogueBlock({ data, onNext }: DialogueBlockProps) {
    const [selectedExchange, setSelectedExchange] = useState<DialogueExchange | null>(null);
    const [activeLineIndex, setActiveLineIndex] = useState<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const soundRef = useRef<Audio.Sound | null>(null);
    const playbackIndexRef = useRef<number>(0);
    const startTime = useRef(Date.now());

    // Handle continue - track as "correct" (passive completion)
    const handleContinue = useCallback(() => {
        const durationMs = Date.now() - startTime.current;
        onNext({ correct: true, durationMs });
    }, [onNext]);

    // Play a single exchange audio
    const playExchangeAudio = useCallback(async (exchange: DialogueExchange) => {
        if (exchange.audioUrl) {
            try {
                const { sound } = await Audio.Sound.createAsync(
                    { uri: exchange.audioUrl },
                    { shouldPlay: true }
                );
                sound.setOnPlaybackStatusUpdate((status) => {
                    if (status.isLoaded && status.didJustFinish) {
                        sound.unloadAsync();
                    }
                });
            } catch (err) {
                console.log('[DialogueBlock] Audio play failed:', err);
            }
        }
    }, []);

    // Handle tap on an exchange
    const handleExchangeTap = useCallback(async (exchange: DialogueExchange) => {
        setSelectedExchange(exchange);
        await playExchangeAudio(exchange);
    }, [playExchangeAudio]);

    // Play all exchanges sequentially
    const playAllExchanges = useCallback(async () => {
        if (isPlaying) {
            // Stop playback
            if (soundRef.current) {
                await soundRef.current.stopAsync();
                await soundRef.current.unloadAsync();
                soundRef.current = null;
            }
            setIsPlaying(false);
            setActiveLineIndex(null);
            return;
        }

        setIsPlaying(true);
        playbackIndexRef.current = 0;

        const playNext = async (index: number) => {
            if (index >= data.exchanges.length) {
                setIsPlaying(false);
                setActiveLineIndex(null);
                return;
            }

            const exchange = data.exchanges[index];
            setActiveLineIndex(index);

            if (exchange.audioUrl) {
                try {
                    const { sound } = await Audio.Sound.createAsync(
                        { uri: exchange.audioUrl },
                        { shouldPlay: true }
                    );
                    soundRef.current = sound;

                    sound.setOnPlaybackStatusUpdate((status: AVPlaybackStatus) => {
                        if (status.isLoaded && status.didJustFinish) {
                            sound.unloadAsync();
                            soundRef.current = null;
                            // Play next exchange
                            playNext(index + 1);
                        }
                    });
                } catch (err) {
                    console.log('[DialogueBlock] Audio failed:', err);
                    // Continue to next even if this one fails
                    playNext(index + 1);
                }
            } else {
                // No audio for this exchange, wait a bit and continue
                setTimeout(() => playNext(index + 1), 1000);
            }
        };

        await playNext(0);
    }, [isPlaying, data.exchanges]);

    // Cleanup on unmount
    React.useEffect(() => {
        return () => {
            if (soundRef.current) {
                soundRef.current.unloadAsync();
            }
        };
    }, []);

    return (
        <View style={styles.container}>
            <BlockHeader
                icon={MessageCircle}
                iconColor={colors.primary}
                title={data.title || 'Dialogue'}
                subtitle="Tap to hear and translate"
            />

            <View style={styles.mainContent}>
                <ScrollView 
                    style={styles.scrollContainer}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.dialogueContainer}>
                        {data.exchanges.map((exchange, idx) => {
                            const isActive = activeLineIndex === idx;
                            return (
                                <TouchableOpacity 
                                    key={idx} 
                                    style={[
                                        styles.exchangeRow,
                                        isActive && styles.exchangeRowActive
                                    ]}
                                    onPress={() => handleExchangeTap(exchange)}
                                    activeOpacity={0.7}
                                >
                                    {/* Speaker label */}
                                    <View style={[
                                        styles.speakerBubble,
                                        exchange.speaker === 'A' ? styles.speakerA : styles.speakerB,
                                        isActive && styles.speakerActive
                                    ]}>
                                        <Text style={styles.speakerText}>{exchange.speaker}</Text>
                                    </View>

                                    {/* Message bubble */}
                                    <View style={[
                                        styles.messageBubble,
                                        exchange.speaker === 'A' ? styles.messageA : styles.messageB,
                                        isActive && styles.messageBubbleActive
                                    ]}>
                                        <SentenceRubyText 
                                            hanzi={exchange.hanzi}
                                            pinyin={exchange.pinyin}
                                            isActive={isActive}
                                        />
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </ScrollView>
            </View>

            {/* Footer with play button + continue */}
            <View style={styles.footer}>
                <View style={styles.footerRow}>
                    {/* Play/Pause Button - 20% */}
                    <TouchableOpacity 
                        onPress={playAllExchanges} 
                        activeOpacity={0.8}
                        style={styles.playButtonContainer}
                    >
                        <View style={[styles.playButton, isPlaying && styles.playButtonActive]}>
                            {isPlaying ? (
                                <Pause size={24} color={isPlaying ? 'white' : colors.primary} />
                            ) : (
                                <Play size={24} color={colors.primary} />
                            )}
                        </View>
                    </TouchableOpacity>

                    {/* Continue Button - 80% */}
                    <TouchableOpacity onPress={handleContinue} activeOpacity={0.9} style={styles.continueContainer}>
                        <LinearGradient
                            colors={[colors.primary, '#4338ca']}
                            style={styles.continueButton}
                        >
                            <Text style={styles.continueText}>Continue</Text>
                            <ArrowRight size={20} color="white" />
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Exchange popup - shows translation + audio */}
            {selectedExchange && (
                <Modal visible transparent animationType="fade" onRequestClose={() => setSelectedExchange(null)}>
                    <Pressable style={styles.modalOverlay} onPress={() => setSelectedExchange(null)}>
                        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.popupContainer}>
                            <Pressable onPress={(e) => e.stopPropagation()}>
                                <View style={styles.popup}>
                                    <TouchableOpacity style={styles.closeButton} onPress={() => setSelectedExchange(null)}>
                                        <X size={20} color={colors.textSecondary} />
                                    </TouchableOpacity>
                                    
                                    {/* Hanzi */}
                                    <Text style={styles.popupHanzi}>{selectedExchange.hanzi}</Text>
                                    
                                    {/* Pinyin */}
                                    {selectedExchange.pinyin && (
                                        <Text style={styles.popupPinyin}>{selectedExchange.pinyin}</Text>
                                    )}
                                    
                                    {/* Translation */}
                                    {selectedExchange.translation && (
                                        <Text style={styles.popupTranslation}>{selectedExchange.translation}</Text>
                                    )}
                                    
                                    {/* Audio button */}
                                    {selectedExchange.audioUrl && (
                                        <TouchableOpacity 
                                            style={styles.popupPlayButton}
                                            onPress={() => playExchangeAudio(selectedExchange)}
                                            activeOpacity={0.7}
                                        >
                                            <Play size={20} color="white" />
                                            <Text style={styles.popupPlayText}>Play Again</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </Pressable>
                        </Animated.View>
                    </Pressable>
                </Modal>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        paddingTop: spacing.xxl * 1.5,
        paddingHorizontal: spacing.lg,
    },
    mainContent: {
        flex: 1,
        marginTop: spacing.md,
    },
    scrollContainer: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: spacing.xl,
    },
    dialogueContainer: {
        gap: spacing.md,
    },
    exchangeRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        borderRadius: borderRadius.lg,
        padding: 2,
    },
    exchangeRowActive: {
        backgroundColor: 'rgba(99, 102, 241, 0.08)',
    },
    speakerBubble: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    speakerA: {
        backgroundColor: colors.primary,
    },
    speakerB: {
        backgroundColor: colors.success,
    },
    speakerActive: {
        transform: [{ scale: 1.1 }],
    },
    speakerText: {
        color: 'white',
        fontWeight: '700',
        fontSize: 15,
    },
    messageBubble: {
        flex: 1,
        backgroundColor: 'white',
        borderRadius: borderRadius.lg,
        padding: spacing.sm,
        paddingVertical: spacing.md,
        ...shadows.sm,
    },
    messageA: {
        borderTopLeftRadius: 4,
    },
    messageB: {
        borderTopLeftRadius: 4,
    },
    messageBubbleActive: {
        borderWidth: 2,
        borderColor: colors.primary,
    },
    footer: {
        paddingVertical: spacing.lg,
    },
    footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    playButtonContainer: {
        width: '20%',
    },
    playButton: {
        height: 56,
        borderRadius: borderRadius.full,
        backgroundColor: 'white',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: colors.primary,
        ...shadows.sm,
    },
    playButtonActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    continueContainer: {
        flex: 1,
    },
    continueButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        borderRadius: borderRadius.full,
        gap: spacing.sm,
        ...shadows.md,
    },
    continueText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    popupContainer: {
        width: '85%',
        maxWidth: 320,
    },
    popup: {
        backgroundColor: 'white',
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        paddingTop: spacing.xxl,
        alignItems: 'center',
        ...shadows.lg,
        position: 'relative',
    },
    closeButton: {
        position: 'absolute',
        top: spacing.md,
        right: spacing.md,
        padding: spacing.xs,
    },
    popupHanzi: {
        fontSize: 32,
        fontWeight: '700',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    popupPinyin: {
        fontSize: 18,
        fontWeight: '500',
        color: colors.primary,
        marginTop: spacing.sm,
        textAlign: 'center',
    },
    popupTranslation: {
        fontSize: 16,
        color: colors.textSecondary,
        textAlign: 'center',
        marginTop: spacing.md,
        fontStyle: 'italic',
        lineHeight: 24,
    },
    popupPlayButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        backgroundColor: colors.primary,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.lg,
        borderRadius: borderRadius.full,
        marginTop: spacing.lg,
    },
    popupPlayText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
    },
});
