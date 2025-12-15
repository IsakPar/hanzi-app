/**
 * ReadingBlock - Natural text flow with sentence-by-sentence audio
 * 
 * Features:
 * - Natural paragraph text flow (like a book)
 * - Pinyin centered under each word (using comma system)
 * - Tap word for translation + audio
 * - Sequential sentence audio with highlighting
 * - 1 second pause between sentences
 */

import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, Pressable } from 'react-native';
import { ReadingBlockContent } from '../../../types/lesson';
import { colors, spacing, borderRadius, shadows } from '../../../theme';
import { ArrowRight, BookOpen, Play, Pause, X } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useLessonSettings } from '../../../context/LessonSettingsContext';
import { PlayAudioButton } from '../PlayAudioButton';
import { BlockHeader } from '../BlockHeader';
import { Audio } from 'expo-av';

interface ReadingBlockProps {
    data: ReadingBlockContent;
    onNext: () => void;
}

interface WordInfo {
    hanzi: string;
    pinyin?: string;
    translation?: string;
    audioUrl?: string;
}

export function ReadingBlock({ data, onNext }: ReadingBlockProps) {
    const [selectedWord, setSelectedWord] = useState<WordInfo | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentSentenceIndex, setCurrentSentenceIndex] = useState<number>(-1);
    const { showPinyin } = useLessonSettings();
    const soundRef = useRef<Audio.Sound | null>(null);
    const isPlayingRef = useRef(false);

    const handleWordTap = useCallback(async (word: WordInfo) => {
        setSelectedWord(word);
        
        // Auto-play audio if available
        if (word.audioUrl) {
            try {
                const { sound } = await Audio.Sound.createAsync(
                    { uri: word.audioUrl },
                    { shouldPlay: true }
                );
                sound.setOnPlaybackStatusUpdate((status) => {
                    if (status.isLoaded && status.didJustFinish) {
                        sound.unloadAsync();
                    }
                });
            } catch (err) {
                console.log('[ReadingBlock] Audio play failed:', err);
            }
        }
    }, []);

    const closePopup = useCallback(() => {
        setSelectedWord(null);
    }, []);

    // Play sentences sequentially with highlighting
    const playSentencesSequentially = useCallback(async () => {
        const sentenceAudios = data.sentenceAudios || [];
        
        if (sentenceAudios.length === 0) {
            // Fallback to single audio if no sentence audios
            if (data.audioUrl) {
                try {
                    const { sound } = await Audio.Sound.createAsync(
                        { uri: data.audioUrl },
                        { shouldPlay: true }
                    );
                    soundRef.current = sound;
                    setIsPlaying(true);
                    isPlayingRef.current = true;
                    
                    sound.setOnPlaybackStatusUpdate((status) => {
                        if (status.isLoaded && status.didJustFinish) {
                            setIsPlaying(false);
                            isPlayingRef.current = false;
                            sound.unloadAsync();
                            soundRef.current = null;
                        }
                    });
                } catch (err) {
                    console.log('[ReadingBlock] Audio failed:', err);
                }
            }
            return;
        }

        setIsPlaying(true);
        isPlayingRef.current = true;

        for (let i = 0; i < sentenceAudios.length; i++) {
            if (!isPlayingRef.current) break; // User stopped playback
            
            const sentence = sentenceAudios[i];
            setCurrentSentenceIndex(i);

            try {
                const { sound } = await Audio.Sound.createAsync(
                    { uri: sentence.audioUrl },
                    { shouldPlay: true }
                );
                soundRef.current = sound;

                // Wait for this sentence to finish
                await new Promise<void>((resolve) => {
                    sound.setOnPlaybackStatusUpdate((status) => {
                        if (status.isLoaded && status.didJustFinish) {
                            sound.unloadAsync();
                            soundRef.current = null;
                            resolve();
                        }
                    });
                });

                // 1 second pause between sentences (except after last)
                if (i < sentenceAudios.length - 1 && isPlayingRef.current) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            } catch (err) {
                console.log('[ReadingBlock] Sentence audio failed:', err);
            }
        }

        setIsPlaying(false);
        isPlayingRef.current = false;
        setCurrentSentenceIndex(-1);
    }, [data.sentenceAudios, data.audioUrl]);

    const stopPlayback = useCallback(async () => {
        isPlayingRef.current = false;
        if (soundRef.current) {
            await soundRef.current.stopAsync();
            await soundRef.current.unloadAsync();
            soundRef.current = null;
        }
        setIsPlaying(false);
        setCurrentSentenceIndex(-1);
    }, []);

    const togglePlayback = useCallback(async () => {
        if (isPlaying) {
            await stopPlayback();
        } else {
            await playSentencesSequentially();
        }
    }, [isPlaying, playSentencesSequentially, stopPlayback]);

    // Cleanup audio on unmount
    React.useEffect(() => {
        return () => {
            isPlayingRef.current = false;
            if (soundRef.current) {
                soundRef.current.unloadAsync();
            }
        };
    }, []);

    // Check if a segment index is in the currently playing sentence
    const isSegmentHighlighted = useCallback((segmentIndex: number) => {
        if (currentSentenceIndex < 0) return false;
        const sentenceAudios = data.sentenceAudios || [];
        if (currentSentenceIndex >= sentenceAudios.length) return false;
        
        const sentence = sentenceAudios[currentSentenceIndex];
        return segmentIndex >= sentence.startIndex && segmentIndex <= sentence.endIndex;
    }, [currentSentenceIndex, data.sentenceAudios]);

    // Check if we have any audio (either sentence audios or single audio)
    const hasAudio = (data.sentenceAudios && data.sentenceAudios.length > 0) || !!data.audioUrl;

    return (
        <View style={styles.container}>
            {/* Header */}
            <BlockHeader
                icon={BookOpen}
                iconColor={colors.primary}
                title={data.title || 'Reading'}
                subtitle="Tap any word to learn more"
            />

            {/* Main content area */}
            <View style={styles.mainContent}>
                <ScrollView 
                    style={styles.scrollContainer}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Natural text flow */}
                    <View style={styles.textFlow}>
                        {data.segmentedContent && data.segmentedContent.length > 0 ? (
                            data.segmentedContent.map((segment, index) => {
                                const isNewline = segment.hanzi === '\n';
                                const isPunctuation = /^[，。！？、；：""''（）【】!?,.\s]$/.test(segment.hanzi);
                                const isHighlighted = isSegmentHighlighted(index);

                                if (isNewline) {
                                    return <View key={index} style={styles.lineBreak} />;
                                }

                                if (isPunctuation) {
                                    return (
                                        <View key={index} style={styles.punctuation}>
                                            <Text style={[
                                                styles.punctuationText,
                                                isHighlighted && styles.highlightedText
                                            ]}>
                                                {segment.hanzi}
                                            </Text>
                                            <Text style={[styles.pinyinSpacer, { opacity: showPinyin ? 1 : 0 }]}> </Text>
                                        </View>
                                    );
                                }

                                return (
                                    <WordUnit
                                        key={index}
                                        hanzi={segment.hanzi}
                                        pinyin={segment.pinyin}
                                        translation={segment.translation}
                                        audioUrl={segment.audioUrl}
                                        showPinyin={showPinyin}
                                        isHighlighted={isHighlighted}
                                        onTap={handleWordTap}
                                    />
                                );
                            })
                        ) : (
                            <Text style={styles.plainText}>{data.content}</Text>
                        )}
                    </View>
                </ScrollView>
            </View>

            {/* Footer with Play and Continue */}
            <View style={styles.footer}>
                <View style={styles.footerRow}>
                    {/* Play/Pause Button */}
                    <TouchableOpacity 
                        onPress={togglePlayback} 
                        activeOpacity={0.8}
                        style={styles.playButtonContainer}
                        disabled={!hasAudio}
                    >
                        <View style={[
                            styles.playButton, 
                            isPlaying && styles.playButtonActive,
                            !hasAudio && styles.playButtonDisabled
                        ]}>
                            {isPlaying ? (
                                <Pause size={24} color="white" />
                            ) : (
                                <Play size={24} color={hasAudio ? colors.primary : '#CBD5E1'} />
                            )}
                        </View>
                    </TouchableOpacity>

                    {/* Continue Button */}
                    <TouchableOpacity onPress={onNext} activeOpacity={0.9} style={styles.continueContainer}>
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

            {/* Word Popup Modal */}
            <WordPopup word={selectedWord} onClose={closePopup} />
        </View>
    );
}

/**
 * WordUnit - A single word with pinyin centered underneath
 */
function WordUnit({ hanzi, pinyin, translation, audioUrl, showPinyin, isHighlighted, onTap }: {
    hanzi: string;
    pinyin?: string;
    translation?: string;
    audioUrl?: string;
    showPinyin: boolean;
    isHighlighted?: boolean;
    onTap: (word: WordInfo) => void;
}) {
    return (
        <TouchableOpacity
            onPress={() => onTap({ hanzi, pinyin, translation, audioUrl })}
            activeOpacity={0.6}
            style={styles.wordUnit}
        >
            {/* Hanzi */}
            <Text style={[
                styles.hanzi,
                isHighlighted && styles.highlightedText
            ]}>
                {hanzi}
            </Text>
            
            {/* Pinyin - centered under the word */}
            <Text style={[
                styles.pinyin, 
                { opacity: showPinyin ? 1 : 0 },
                isHighlighted && styles.highlightedPinyin
            ]}>
                {pinyin || ' '}
            </Text>
        </TouchableOpacity>
    );
}

/**
 * Word popup with translation and audio
 */
function WordPopup({ word, onClose }: { word: WordInfo | null; onClose: () => void }) {
    if (!word) return null;

    return (
        <Modal
            visible={!!word}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <Pressable style={styles.modalOverlay} onPress={onClose}>
                <Animated.View 
                    entering={FadeIn.duration(150)} 
                    exiting={FadeOut.duration(100)}
                    style={styles.popupContainer}
                >
                    <Pressable onPress={(e) => e.stopPropagation()}>
                        <View style={styles.popup}>
                            {/* Close button */}
                            <TouchableOpacity 
                                style={styles.closeButton} 
                                onPress={onClose}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            >
                                <X size={20} color={colors.textSecondary} />
                            </TouchableOpacity>

                            {/* Hanzi */}
                            <Text style={styles.popupHanzi}>{word.hanzi}</Text>
                            
                            {/* Pinyin */}
                            {word.pinyin && (
                                <Text style={styles.popupPinyin}>{word.pinyin}</Text>
                            )}
                            
                            {/* Translation */}
                            {word.translation && (
                                <Text style={styles.popupTranslation}>{word.translation}</Text>
                            )}
                            
                            {/* Audio button */}
                            {word.audioUrl && (
                                <View style={styles.popupAudioRow}>
                                    <PlayAudioButton audioUrl={word.audioUrl} size="md" />
                                </View>
                            )}
                        </View>
                    </Pressable>
                </Animated.View>
            </Pressable>
        </Modal>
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
        marginTop: spacing.lg,
    },

    scrollContainer: {
        flex: 1,
    },

    scrollContent: {
        paddingBottom: spacing.xl,
    },

    // Natural text flow
    textFlow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        justifyContent: 'flex-start',
        rowGap: spacing.md,
    },

    lineBreak: {
        width: '100%',
        height: spacing.md,
    },

    // Word unit
    wordUnit: {
        alignItems: 'center',
        marginRight: 2,
    },

    hanzi: {
        fontSize: 28,
        fontWeight: '500',
        color: colors.textPrimary,
        textAlign: 'center',
    },

    pinyin: {
        fontSize: 12,
        fontWeight: '400',
        color: colors.primary,
        textAlign: 'center',
        marginTop: 2,
        minHeight: 16,
    },

    // Highlighted state (during audio playback)
    highlightedText: {
        color: colors.primary,
        fontWeight: '700',
    },

    highlightedPinyin: {
        color: colors.primary,
        fontWeight: '600',
    },

    // Punctuation
    punctuation: {
        alignItems: 'center',
        marginRight: 4,
    },

    punctuationText: {
        fontSize: 28,
        fontWeight: '500',
        color: colors.textPrimary,
    },

    pinyinSpacer: {
        fontSize: 12,
        minHeight: 16,
    },

    plainText: {
        fontSize: 18,
        lineHeight: 28,
        color: colors.textPrimary,
    },

    // Footer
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

    playButtonDisabled: {
        borderColor: '#E2E8F0',
        backgroundColor: '#F1F5F9',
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

    // Word Popup Modal
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
    },

    popupContainer: {
        width: '80%',
        maxWidth: 280,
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
        fontSize: 56,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },

    popupPinyin: {
        fontSize: 22,
        fontWeight: '500',
        color: colors.primary,
        marginBottom: spacing.xs,
    },

    popupTranslation: {
        fontSize: 16,
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: spacing.md,
    },

    popupAudioRow: {
        marginTop: spacing.sm,
    },
});
