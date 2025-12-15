/**
 * useQuizLogic - Manages quiz/MCQ logic
 * 
 * Features:
 * - Handles answer selection and validation
 * - Tracks wrong answers (persistent red marks)
 * - Resets state when question changes
 * - Tracks timing and attempts
 * - Integrates with feedback (haptics/sounds)
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useLessonFeedback } from './useLessonFeedback';

interface QuizData {
    id?: string;
    question: string;
    correctAnswer: string;
    targetVocabId?: string;
}

interface BlockResult {
    correct: boolean;
    durationMs: number;
    attempts: number;
    targetVocabId?: string;
}

interface UseQuizLogicOptions {
    /** Delay before calling onComplete after correct answer (ms) */
    successDelay?: number;
    /** Maximum attempts before showing answer (0 = unlimited) */
    maxAttempts?: number;
}

interface UseQuizLogicReturn {
    /** Currently selected option (null if none) */
    selectedOption: string | null;
    /** Set of wrong answers (for persistent red marks) */
    wrongAnswers: Set<string>;
    /** Whether the correct answer was selected */
    isCorrect: boolean;
    /** Whether max attempts reached (soft fail) */
    isSoftFail: boolean;
    /** Number of attempts made */
    attempts: number;
    /** Handle option selection */
    handleSelect: (option: string) => void;
    /** Whether an option is disabled (correct found or already wrong) */
    isOptionDisabled: (option: string) => boolean;
    /** Reset state (useful for retrying) */
    reset: () => void;
}

export function useQuizLogic(
    data: QuizData,
    onComplete: (result: BlockResult) => void,
    options: UseQuizLogicOptions = {}
): UseQuizLogicReturn {
    const { successDelay = 800, maxAttempts = 3 } = options;
    
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [wrongAnswers, setWrongAnswers] = useState<Set<string>>(new Set());
    const [isCorrect, setIsCorrect] = useState(false);
    const [isSoftFail, setIsSoftFail] = useState(false);
    const [attempts, setAttempts] = useState(0);
    
    const startTime = useRef(Date.now());
    const { playCorrect, playWrong } = useLessonFeedback();
    
    // Reset all state when question changes
    useEffect(() => {
        setSelectedOption(null);
        setWrongAnswers(new Set());
        setIsCorrect(false);
        setIsSoftFail(false);
        setAttempts(0);
        startTime.current = Date.now();
    }, [data.question, data.id]); // Reset when question or id changes
    
    const handleSelect = useCallback((option: string) => {
        // Can't select if already correct or if this option was already wrong
        if (isCorrect || isSoftFail) return;
        if (wrongAnswers.has(option)) return;
        
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setSelectedOption(option);
        
        const correct = option === data.correctAnswer;
        
        if (correct) {
            setIsCorrect(true);
            playCorrect();
            
            const durationMs = Date.now() - startTime.current;
            setTimeout(() => {
                onComplete({
                    correct: true,
                    durationMs,
                    attempts: newAttempts,
                    targetVocabId: data.targetVocabId,
                });
            }, successDelay);
        } else {
            playWrong();
            setWrongAnswers(prev => new Set(prev).add(option));
            
            // Check for soft fail (max attempts reached)
            if (maxAttempts > 0 && newAttempts >= maxAttempts) {
                setIsSoftFail(true);
                setSelectedOption(data.correctAnswer); // Show correct answer
            }
        }
    }, [isCorrect, isSoftFail, wrongAnswers, attempts, data.correctAnswer, data.targetVocabId, playCorrect, playWrong, onComplete, successDelay, maxAttempts]);
    
    const isOptionDisabled = useCallback((option: string) => {
        return isCorrect || isSoftFail || wrongAnswers.has(option);
    }, [isCorrect, isSoftFail, wrongAnswers]);
    
    const reset = useCallback(() => {
        setSelectedOption(null);
        setWrongAnswers(new Set());
        setIsCorrect(false);
        setIsSoftFail(false);
        setAttempts(0);
        startTime.current = Date.now();
    }, []);
    
    return {
        selectedOption,
        wrongAnswers,
        isCorrect,
        isSoftFail,
        attempts,
        handleSelect,
        isOptionDisabled,
        reset,
    };
}

