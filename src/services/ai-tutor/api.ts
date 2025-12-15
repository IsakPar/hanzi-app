/**
 * AI Tutor API Service
 * 
 * Calls backend to generate personalized AI tutor lessons.
 */

import type { TutorLesson, GenerateLessonResponse } from './types';

// API Configuration
const API_BASE = 'https://hanzimaster-backend-v2.isak-parild.workers.dev';

// ═══════════════════════════════════════════════════════════════════
// GENERATE LESSON
// ═══════════════════════════════════════════════════════════════════

export interface GenerateLessonParams {
  focusWords: string[];
  userLessonPosition: number;
  hskLevel: number;
}

/**
 * Generate an AI tutor lesson focused on weak words
 * 
 * @param params - Focus words and user position
 * @returns Generated lesson with reading + exercises
 */
export async function generateTutorLesson(
  params: GenerateLessonParams
): Promise<TutorLesson> {
  const url = `${API_BASE}/v1/ai-tutor/generate`;
  console.log('[AITutorAPI] Generating lesson:', params);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      focusWords: params.focusWords,
      userLessonPosition: params.userLessonPosition,
      hskLevel: params.hskLevel,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const message = errorData.message || errorData.error || `Generation failed: ${response.status}`;
    console.error('[AITutorAPI] Generation failed:', message);
    throw new Error(message);
  }

  const data: GenerateLessonResponse = await response.json();
  
  if (!data.success || !data.lesson) {
    throw new Error(data.message || 'Failed to generate lesson');
  }

  console.log('[AITutorAPI] Lesson generated:', {
    id: data.lesson.id,
    exerciseCount: data.lesson.exercises.length,
    durationMs: data.lesson.metadata.durationMs,
  });

  return data.lesson;
}

// ═══════════════════════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════════════════════

export interface HealthStatus {
  status: 'healthy' | 'degraded';
  checks: {
    openrouter: boolean;
    pythonValidator: boolean;
    vectorize: boolean;
    database: boolean;
  };
  timestamp: string;
}

/**
 * Check if AI tutor service is available
 */
export async function checkHealth(): Promise<HealthStatus> {
  const url = `${API_BASE}/v1/ai-tutor/health`;

  try {
    const response = await fetch(url);
    return await response.json();
  } catch (error) {
    return {
      status: 'degraded',
      checks: {
        openrouter: false,
        pythonValidator: false,
        vectorize: false,
        database: false,
      },
      timestamp: new Date().toISOString(),
    };
  }
}

