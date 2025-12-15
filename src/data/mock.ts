// Vocabulary Screen Data
export const VOCAB_MODES = [
  { 
    id: 'learn', 
    label: 'Learn', 
    subtitle: 'Smart mix',
    color: '#4F46E5', 
    gradient: ['#EEF2FF', '#C7D2FE'], 
    text: '#312E81' 
  },
  { 
    id: 'review', 
    label: 'Review', 
    subtitle: 'SRS due',
    color: '#D97706', 
    gradient: ['#FFFBEB', '#FDE68A'], 
    text: '#78350F' 
  },
  { 
    id: 'test', 
    label: 'Test', 
    subtitle: '50 random',
    color: '#DC2626', 
    gradient: ['#FEF2F2', '#FECACA'], 
    text: '#7F1D1D' 
  },
  { 
    id: 'writing', 
    label: 'Writing', 
    subtitle: 'Practice strokes',
    color: '#0EA5E9', 
    gradient: ['#F0F9FF', '#BAE6FD'], 
    text: '#0C4A6E',
    isBeta: true,
  },
] as const;

// AI Tutor Data
export const AI_HISTORY = [
  { id: '1', title: 'Ordering Coffee', topic: 'Food', duration: '5m', color: '#4F46E5', completed: true },
  { id: '2', title: 'Taxi Directions', topic: 'Travel', duration: '8m', color: '#059669', completed: false },
  { id: '3', title: 'Family Intro', topic: 'Basics', duration: '12m', color: '#D97706', completed: true },
  { id: '4', title: 'Weather Talk', topic: 'Nature', duration: '6m', color: '#3B82F6', completed: false },
  { id: '5', title: 'Business Cards', topic: 'Work', duration: '10m', color: '#7C3AED', completed: false },
  { id: '6', title: 'Weekend Plans', topic: 'Social', duration: '7m', color: '#DB2777', completed: true },
];

export const AI_LOADING_PHASES = [
  "Analyzing your weak spots...",
  "Structuring conversation...",
  "Generating dialogue...",
  "Finalizing lesson..."
];

// Stories Data
export const STORY_SERIES = [
  { id: 's1', title: 'Journey to the West', count: 12, color: '#F59E0B' },
  { id: 's2', title: 'Modern Beijing', count: 8, color: '#3B82F6' },
  { id: 's3', title: 'Chinese Myths', count: 5, color: '#EC4899' },
  { id: 's4', title: 'Silk Road', count: 6, color: '#8B5CF6' },
];

export const STORY_DOWNLOADS = [
  { id: 'd1', title: 'Buying Train Tickets', level: 'HSK 2', duration: '3m', imageColor: '#60A5FA', downloaded: true },
  { id: 'd2', title: 'Ordering Coffee', level: 'HSK 1', duration: '2m', imageColor: '#F87171', downloaded: true },
];

export const STORIES_LIST = [
  { id: 'hero', title: 'A Weekend in Shanghai', level: 'HSK 3', duration: '15m', imageColor: '#4F46E5', featured: true },
  { id: 1, title: 'The Monkey King', level: 'HSK 3', duration: '5m', imageColor: '#FCD34D' },
  { id: 2, title: 'Mid-Autumn Festival', level: 'HSK 4', duration: '8m', imageColor: '#F472B6' },
  { id: 3, title: 'Teahouse Culture', level: 'HSK 3', duration: '6m', imageColor: '#34D399' },
  { id: 4, title: 'Working Late', level: 'HSK 2', duration: '4m', imageColor: '#A78BFA' },
];

export const ALL_STORIES = [...STORIES_LIST, ...STORY_DOWNLOADS];

// Profile Data
// Generate 18 weeks of data (126 days)
const WEEKS_TO_SHOW = 18;
const DAYS_PER_WEEK = 7;
export const MOCK_HEATMAP_WEEKS = Array.from({ length: WEEKS_TO_SHOW }).map((_, w) => {
  return Array.from({ length: DAYS_PER_WEEK }).map((_, d) => {
    const intensity = Math.random();
    return intensity < 0.3 ? 0 : intensity < 0.6 ? 1 : intensity < 0.85 ? 2 : 3;
  });
});

export const SKILL_DATA = {
  reading: 80,
  listening: 65,
  speaking: 40,
  grammar: 90,
};

export const RETENTION_DATA = [88, 89, 85, 92, 94, 93, 95]; 

