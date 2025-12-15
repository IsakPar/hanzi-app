/**
 * Block Mapper
 * 
 * Transforms R2 curriculum blocks (portal format) to mobile app block format.
 * This is necessary because the portal uses different block type names and structures.
 */

import type { R2Block, R2Lesson, R2Vocab } from './types';
import type { 
  LessonBlock, 
  LessonData,
  HeroBlockContent,
  VocabularyBlockContent,
  GrammarBlockContent,
  SpeakingBlockContent,
  SpeechPracticeV2BlockContent,
  ReadingBlockContent,
  ScrambleBlockContent,
  QuizBlockContent,
  IntruderBlockContent,
  SummaryBlockContent,
  // New independent block types
  DialogueBlockContent,
  DragSentenceBlockContent,
  BuildSentenceBlockContent,
  ExplainBlockContent,
  TipBlockContent,
} from '../../types/lesson';

// ═══════════════════════════════════════════════════════════════════
// AUDIO URL RESOLUTION
// ═══════════════════════════════════════════════════════════════════

const API_BASE = 'https://hanzimaster-backend-v2.isak-parild.workers.dev';

/** Context needed for audio URL resolution */
export interface BlockMapperContext {
  hskLevel: number;
  version: string;
  vocabByHanzi: Map<string, R2Vocab>;
}

/** Current mapping context (set before mapping) */
let currentContext: BlockMapperContext | null = null;

/** Set context for block mapping (call before mapR2LessonToAppLesson) */
export function setBlockMapperContext(ctx: BlockMapperContext): void {
  currentContext = ctx;
}

/** Resolve a relative audio path to a full URL */
function resolveAudioUrl(audioFile: string | null | undefined): string | undefined {
  if (!audioFile || !currentContext) return undefined;
  
  // If already an absolute URL (from portal/CDN), return as-is
  if (audioFile.startsWith('http://') || audioFile.startsWith('https://')) {
    return audioFile;
  }
  
  const cleanVersion = currentContext.version.replace(/^v/, '');
  const baseUrl = `${API_BASE}/v1/releases/${currentContext.hskLevel}/${cleanVersion}`;
  
  // URL-encode the audio file path (handles Chinese characters)
  const encodedPath = audioFile.split('/').map(segment => encodeURIComponent(segment)).join('/');
  return `${baseUrl}/${encodedPath}`;
}

/** Look up vocab by hanzi and get its audio URL */
function getVocabAudioUrl(hanzi: string): string | undefined {
  if (!currentContext) return undefined;
  const vocab = currentContext.vocabByHanzi.get(hanzi);
  if (!vocab?.audioFile) return undefined;
  return resolveAudioUrl(vocab.audioFile);
}

/** Look up vocab by hanzi and get its pinyin */
function getVocabPinyin(hanzi: string): string | undefined {
  if (!currentContext) return undefined;
  const vocab = currentContext.vocabByHanzi.get(hanzi);
  return vocab?.pinyin;
}

/** Look up vocab by hanzi and get its English translation */
function getVocabTranslation(hanzi: string): string | undefined {
  if (!currentContext) return undefined;
  const vocab = currentContext.vocabByHanzi.get(hanzi);
  return vocab?.english;
}

/** Look up vocab and get full enriched data */
function getVocabEnriched(hanzi: string): { pinyin?: string; translation?: string; audioUrl?: string } {
  if (!currentContext) return {};
  const vocab = currentContext.vocabByHanzi.get(hanzi);
  if (!vocab) return {};
  return {
    pinyin: vocab.pinyin,
    translation: vocab.english,
    audioUrl: vocab.audioFile ? resolveAudioUrl(vocab.audioFile) : undefined,
  };
}

// ═══════════════════════════════════════════════════════════════════
// ID GENERATION
// ═══════════════════════════════════════════════════════════════════

let blockCounter = 0;

function generateBlockId(): string {
  blockCounter++;
  return `block_${Date.now()}_${blockCounter}`;
}

// ═══════════════════════════════════════════════════════════════════
// BLOCK MAPPERS
// ═══════════════════════════════════════════════════════════════════

/**
 * Map 'intro' block → 'hero' block
 */
function mapIntroToHero(content: Record<string, any>): HeroBlockContent {
  return {
    id: generateBlockId(),
    type: 'hero',
    title: content.titleEn || content.title || 'Welcome',
    subtitle: content.introText || content.subtitle || '',
    theme: 'bright_morning',
  };
}

/**
 * Map 'hero_hanzi' block → 'vocabulary' block (single item)
 */
function mapHeroHanziToVocabulary(content: Record<string, any>): VocabularyBlockContent {
  const hanzi = content.hanzi || '';
  
  // Resolve audio URL - try enriched audioUrl first, then look up in vocab
  let audioUrl: string | undefined;
  if (content.audioUrl) {
    audioUrl = resolveAudioUrl(content.audioUrl);
  }
  if (!audioUrl) {
    audioUrl = getVocabAudioUrl(hanzi);
  }
  
  return {
    id: generateBlockId(),
    type: 'vocabulary',
    items: [{
      hanzi,
      pinyin: content.pinyin || '',
      meaning: content.translation || content.english || '',
      audioUrl,
      highlight: 'new',
    }],
  };
}

/**
 * Map 'explain' block → 'explain' block (NEW INDEPENDENT TYPE)
 */
function mapExplain(content: Record<string, any>): ExplainBlockContent {
  // Map examples if present
  const examples = (content.examples || []).map((ex: any) => {
    const enriched = getVocabEnriched(ex.hanzi || ex.sentence || '');
    return {
      hanzi: ex.hanzi || ex.sentence || '',
      pinyin: enriched.pinyin || ex.pinyin,
      translation: enriched.translation || ex.translation,
      audioUrl: enriched.audioUrl,
    };
  });

  return {
    id: generateBlockId(),
    type: 'explain',
    title: content.title || 'Explanation',
    description: content.markdown || content.content || '',
    examples: examples.length > 0 ? examples : undefined,
  };
}

/**
 * Map 'tip' block → 'tip' block (NEW INDEPENDENT TYPE)
 */
function mapTip(content: Record<string, any>): TipBlockContent {
  return {
    id: generateBlockId(),
    type: 'tip',
    title: content.title || 'Tip',
    content: content.markdown || content.content || '',
    icon: content.icon,
  };
}

/**
 * Map 'pattern' block → 'grammar' block with examples
 */
function mapPatternToGrammar(content: Record<string, any>): GrammarBlockContent {
  const examples = (content.examples || []).map((ex: any) => ({
    sentence: ex.hanzi || '',
    pinyin: ex.pinyin || '',
    translation: ex.translation || '',
  }));

  return {
    id: generateBlockId(),
    type: 'grammar',
    title: content.title || 'Pattern',
    description: content.template || '',
    examples,
  };
}

/**
 * Map 'exercise_drag_sentence' block → 'drag_sentence' block (NEW INDEPENDENT TYPE)
 */
function mapDragSentence(content: Record<string, any>): DragSentenceBlockContent {
  const wordPool = content.wordPool || [];
  
  // Enrich segments with pinyin from vocabulary
  const segmentsEnriched = wordPool.map((hanzi: string) => ({
    hanzi,
    pinyin: getVocabPinyin(hanzi),
  }));

  return {
    id: generateBlockId(),
    type: 'drag_sentence',
    english: content.instruction || 'Put the words in order',
    segments: wordPool,
    segmentsEnriched,
    correctOrder: content.correctOrder || [],
    audioUrl: content.audioUrl ? resolveAudioUrl(content.audioUrl) : undefined,
  };
}

/**
 * Map 'exercise_multiple_choice' block → 'quiz' block
 */
function mapMultipleChoiceToQuiz(content: Record<string, any>): QuizBlockContent {
  const options = (content.options || []).map((opt: any) => 
    typeof opt === 'string' ? opt : opt.text || ''
  );
  
  const correctOption = (content.options || []).find((opt: any) => opt.isCorrect);
  const correctAnswer = correctOption 
    ? (typeof correctOption === 'string' ? correctOption : correctOption.text || '')
    : options[0] || '';

  // Build question with context if available
  let question = content.question || 'Choose the correct answer';
  if (content.questionHanzi) {
    question = `${content.questionHanzi}\n${question}`;
  }

  // Get audio URL - prefer questionAudioUrl (enriched), then correct option, then content.audioUrl
  // Need to resolve relative paths to full URLs
  let audioUrl: string | undefined;
  const rawAudioUrl = content.questionAudioUrl || correctOption?.audioUrl || content.audioUrl;
  if (rawAudioUrl) {
    audioUrl = resolveAudioUrl(rawAudioUrl);
  }

  return {
    id: generateBlockId(),
    type: 'quiz',
    question,
    questionPinyin: content.questionPinyin,
    options,
    correctAnswer,
    explanation: content.explanation,
    audioUrl,
  };
}

/**
 * Map 'exercise_spot_error' block → 'intruder' block
 */
function mapSpotErrorToIntruder(content: Record<string, any>): IntruderBlockContent {
  const words = content.words || [];
  const incorrectIndex = content.incorrectWordIndex ?? 0;
  
  const segments = words.map((word: string, index: number) => ({
    text: word,
    isIntruder: index === incorrectIndex,
  }));

  // Enrich segments with pinyin
  const segmentsEnriched = words.map((word: string, index: number) => ({
    hanzi: word,
    pinyin: getVocabPinyin(word),
    isIntruder: index === incorrectIndex,
  }));

  return {
    id: generateBlockId(),
    type: 'intruder',
    sentence: words.join(''),
    intruderIndex: incorrectIndex,
    segments,
    segmentsEnriched,
  };
}

/**
 * Map 'exercise_build_sentence' block → 'build_sentence' block (fill-in-blank style)
 * 
 * New format: sentence with ___ marker, correctAnswer, distractors
 * Legacy format: slots array with isFixed/content
 */
function mapBuildSentence(content: Record<string, any>): BuildSentenceBlockContent {
  let sentenceParts: string[] = [];
  let correctAnswer = '';
  let options: string[] = [];
  
  // Handle new intuitive format
  if (content.sentence && content.correctAnswer) {
    // Split sentence by ___ to get parts
    sentenceParts = content.sentence.split('___');
    correctAnswer = content.correctAnswer;
    options = [correctAnswer, ...(content.distractors || [])].filter(Boolean);
  }
  // Handle legacy slots format
  else if (content.slots?.length) {
    const parts: string[] = [];
    let currentPart = '';
    
    for (const slot of content.slots) {
      if (slot.isFixed && slot.content) {
        currentPart += slot.content;
      } else {
        // This is a blank
        parts.push(currentPart);
        currentPart = '';
      }
    }
    parts.push(currentPart); // Push last part
    
    sentenceParts = parts;
    correctAnswer = content.correctAnswer || (content.correctSentence?.[0] || '');
    options = content.phrasePool || [];
  }
  
  // Shuffle options
  const shuffledOptions = [...options].sort(() => Math.random() - 0.5);
  
  // Enrich sentence parts with pinyin
  const sentencePartsEnriched = sentenceParts.map((part: string) => ({
    hanzi: part,
    pinyin: part ? getVocabPinyin(part) || part.split('').map(c => getVocabPinyin(c) || '').join(' ') : '',
  }));
  
  // Enrich options with pinyin
  const optionsEnriched = shuffledOptions.map((hanzi: string) => ({
    hanzi,
    pinyin: getVocabPinyin(hanzi),
  }));

  return {
    id: generateBlockId(),
    type: 'build_sentence',
    sentenceParts,
    sentencePartsEnriched,
    options: shuffledOptions,
    optionsEnriched,
    correctAnswer,
    english: content.instruction || 'Complete the sentence',
    audioUrl: content.audioUrl ? resolveAudioUrl(content.audioUrl) : undefined,
  };
}

/**
 * Map 'reading_passage' block → 'reading' block
 * 
 * Supports comma-delimited format for perfect word-level pinyin alignment:
 * "你好,！,我,是,老师,。" → each segment is a word or punctuation
 * 
 * Falls back to character-by-character for legacy format.
 */
function mapReadingPassageToReading(content: Record<string, any>): ReadingBlockContent {
  const paragraphs = content.paragraphs || [];
  
  // Combine paragraphs into display content string (strip commas for display)
  const contentText = paragraphs.map((p: any) => {
    const hanzi = p.hanzi || '';
    // If comma-delimited, join without commas for display
    if (hanzi.includes(',')) {
      return hanzi.split(',').map((s: string) => s.trim()).join('');
    }
    return hanzi;
  }).join('\n\n');
  
  // Build segmented content with vocab enrichment
  const segmentedContent: { hanzi: string; pinyin?: string; translation?: string; audioUrl?: string }[] = [];
  
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const paragraph = paragraphs[pIdx];
    if (paragraph.hanzi) {
      const hanziText = paragraph.hanzi as string;
      
      // Check if using comma-delimited format (preferred)
      if (hanziText.includes(',')) {
        // NEW: Comma-delimited word parsing for perfect alignment
        const words = hanziText.split(',').map((w: string) => w.trim()).filter(Boolean);
        
        for (const word of words) {
          // Check if this segment is punctuation only
          const isPunctuation = /^[，。！？、；：""''（）!?,.\s]+$/.test(word);
          
          if (isPunctuation) {
            segmentedContent.push({ hanzi: word });
          } else {
            // Look up word in vocab DB - perfect word-level data!
            const enriched = getVocabEnriched(word);
            segmentedContent.push({
              hanzi: word,
              pinyin: enriched.pinyin,
              translation: enriched.translation,
              audioUrl: enriched.audioUrl,
            });
          }
        }
      } else {
        // LEGACY: Character-by-character fallback for old format
        const chars = hanziText.split('');
        const pinyinParts = (paragraph.pinyin || '').split(/\s+/).filter(Boolean);
        let pinyinIndex = 0;
        
        for (const char of chars) {
          const isPunctuation = /[，。！？、；：""''（）\s\n!?,.]/.test(char);
          
          if (isPunctuation) {
            segmentedContent.push({ hanzi: char });
          } else {
            const enriched = getVocabEnriched(char);
            segmentedContent.push({
              hanzi: char,
              pinyin: enriched.pinyin || pinyinParts[pinyinIndex] || undefined,
              translation: enriched.translation,
              audioUrl: enriched.audioUrl,
            });
            pinyinIndex++;
          }
        }
      }
    }
    
    // Add paragraph break if not last paragraph
    if (pIdx < paragraphs.length - 1) {
      segmentedContent.push({ hanzi: '\n' });
    }
  }

  // Build sentenceAudios array for sequential playback with highlighting
  // Each paragraph with audio = one sentence audio entry
  const sentenceAudios: { audioUrl: string; startIndex: number; endIndex: number }[] = [];
  let currentIndex = 0;
  
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const paragraph = paragraphs[pIdx];
    const audioUrl = paragraph.audioUrl ? resolveAudioUrl(paragraph.audioUrl) : null;
    
    // Count segments in this paragraph
    let segmentCount = 0;
    if (paragraph.hanzi) {
      const hanziText = paragraph.hanzi as string;
      if (hanziText.includes(',')) {
        segmentCount = hanziText.split(',').map((w: string) => w.trim()).filter(Boolean).length;
      } else {
        segmentCount = hanziText.split('').length;
      }
    }
    
    if (audioUrl && segmentCount > 0) {
      sentenceAudios.push({
        audioUrl,
        startIndex: currentIndex,
        endIndex: currentIndex + segmentCount - 1,
      });
    }
    
    currentIndex += segmentCount;
    
    // Account for paragraph break
    if (pIdx < paragraphs.length - 1) {
      currentIndex++; // For the '\n' segment
    }
  }

  return {
    id: generateBlockId(),
    type: 'reading',
    title: content.instruction || 'Reading',
    content: contentText,
    segmentedContent: segmentedContent.length > 0 ? segmentedContent : undefined,
    audioUrl: paragraphs[0]?.audioUrl ? resolveAudioUrl(paragraphs[0].audioUrl) : undefined,
    sentenceAudios: sentenceAudios.length > 0 ? sentenceAudios : undefined,
  };
}

/**
 * Map 'reading_comprehension' block → multiple 'quiz' blocks
 */
function mapReadingComprehensionToQuizzes(content: Record<string, any>): QuizBlockContent[] {
  const questions = content.questions || [];
  
  return questions.map((q: any) => {
    const options = (q.choices || []).map((c: any) => 
      typeof c === 'string' ? c : c.text || ''
    );
    
    const correctChoice = (q.choices || []).find((c: any) => c.isCorrect);
    const correctAnswer = correctChoice 
      ? (typeof correctChoice === 'string' ? correctChoice : correctChoice.text || '')
      : options[0] || '';

    return {
      id: generateBlockId(),
      type: 'quiz' as const,
      question: q.question || 'Answer the question',
      options,
      correctAnswer,
    };
  });
}

/**
 * Map 'speaking_practice' block → 'speaking' block
 */
function mapSpeakingPracticeToSpeaking(content: Record<string, any>): SpeakingBlockContent {
  const rawAudioUrl = content.reference_audio_url || content.referenceAudioUrl || content.audioUrl;
  return {
    id: generateBlockId(),
    type: 'speaking',
    targetSentence: content.target_text || content.targetText || '',
    pinyin: content.target_pinyin || content.targetPinyin || '',
    translation: content.target_english || content.targetEnglish || '',
    audioUrl: rawAudioUrl ? resolveAudioUrl(rawAudioUrl) : undefined,
  };
}

/**
 * Map 'speech_practice_v2' block → 'speech_practice_v2' block (direct)
 */
function mapSpeechPracticeV2(content: Record<string, any>): SpeechPracticeV2BlockContent {
  const segments = (content.segments || []).map((seg: any) => ({
    word: seg.word || '',
    pinyin: seg.pinyin || '',
    writtenTone: seg.writtenTone ?? 0,
    actualTone: seg.actualTone ?? seg.writtenTone ?? 0,
    startMs: seg.startMs ?? 0,
    endMs: seg.endMs ?? 0,
  }));

  return {
    id: generateBlockId(),
    type: 'speech_practice_v2',
    instruction: content.instruction || 'Repeat this phrase',
    text: content.text || '',
    pinyin: content.pinyin || '',
    meaning: content.meaning || '',
    audioUrl: content.audioUrl ? resolveAudioUrl(content.audioUrl) : undefined,
    audioDurationMs: content.audioDurationMs,
    mfccUrl: content.mfccUrl ? resolveAudioUrl(content.mfccUrl) : undefined,
    segments,
    hint: content.hint,
    isMandatory: content.isMandatory,
  };
}

/**
 * Map 'dialogue' block → 'dialogue' block (NEW INDEPENDENT TYPE)
 * 
 * Supports comma-delimited format for perfect word-level pinyin:
 * "你好,！,我,是,老师,。" → each segment is looked up in vocab
 */
function mapDialogue(content: Record<string, any>): DialogueBlockContent {
  const exchanges = content.exchanges || [];
  
  // Map exchanges with comma-delimited support
  const mappedExchanges = exchanges.map((ex: any) => {
    const text = ex.text || '';
    let hanzi = text;
    let pinyin = ex.pinyin || '';
    let translation = ex.translation || '';
    
    // Check if using comma-delimited format (preferred)
    if (text.includes(',')) {
      // Parse comma-delimited words
      const words = text.split(',').map((w: string) => w.trim()).filter(Boolean);
      
      // Build display hanzi (strip commas)
      hanzi = words.join('');
      
      // Build pinyin by looking up each word in vocab
      const pinyinParts: string[] = [];
      for (const word of words) {
        const isPunctuation = /^[，。！？、；：""''（）!?,.\s]+$/.test(word);
        if (!isPunctuation) {
          const enriched = getVocabEnriched(word);
          if (enriched.pinyin) {
            pinyinParts.push(enriched.pinyin);
          }
        }
      }
      // Only override pinyin if we got vocab matches
      if (pinyinParts.length > 0) {
        pinyin = pinyinParts.join(' ');
      }
      
      // Try to get translation from first non-punctuation word if not provided
      if (!translation) {
        for (const word of words) {
          const isPunctuation = /^[，。！？、；：""''（）!?,.\s]+$/.test(word);
          if (!isPunctuation) {
            const enriched = getVocabEnriched(word);
            if (enriched.translation) {
              // Don't use single word translation for full sentence
              break;
            }
          }
        }
      }
    } else {
      // Legacy: try to enrich full text as one lookup
      const enriched = getVocabEnriched(text);
      pinyin = enriched.pinyin || ex.pinyin || '';
      translation = enriched.translation || ex.translation || '';
    }
    
    return {
      speaker: ex.speaker || 'A',
      hanzi,
      pinyin,
      translation,
      audioUrl: ex.audioUrl ? resolveAudioUrl(ex.audioUrl) : undefined,
    };
  });

  return {
    id: generateBlockId(),
    type: 'dialogue',
    title: content.scenario || 'Dialogue',
    exchanges: mappedExchanges,
    audioUrl: content.audioUrl ? resolveAudioUrl(content.audioUrl) : undefined,
  };
}

/**
 * Map 'celebration' block → 'summary' block
 */
function mapCelebrationToSummary(content: Record<string, any>): SummaryBlockContent {
  return {
    id: generateBlockId(),
    type: 'summary',
    xpEarned: content.xpEarned || 100,
    repairedWords: content.repairedWords || [],
  };
}

// ═══════════════════════════════════════════════════════════════════
// MAIN MAPPER
// ═══════════════════════════════════════════════════════════════════

/**
 * Map a single R2 block to app block(s)
 * Returns an array because some blocks (like reading_comprehension) become multiple blocks
 */
export function mapR2BlockToAppBlocks(r2Block: R2Block): LessonBlock[] {
  const { type, content } = r2Block;
  
  try {
    switch (type) {
      case 'intro':
        return [mapIntroToHero(content)];
        
      case 'hero_hanzi':
        return [mapHeroHanziToVocabulary(content)];
        
      case 'explain':
        return [mapExplain(content)];
        
      case 'tip':
        return [mapTip(content)];
        
      case 'pattern':
        return [mapPatternToGrammar(content)];
        
      case 'exercise_drag_sentence':
        return [mapDragSentence(content)];
        
      case 'exercise_multiple_choice':
        return [mapMultipleChoiceToQuiz(content)];
        
      case 'exercise_spot_error':
        return [mapSpotErrorToIntruder(content)];
        
      case 'exercise_build_sentence':
        return [mapBuildSentence(content)];
        
      case 'reading_passage':
        return [mapReadingPassageToReading(content)];
        
      case 'reading_comprehension':
        // This returns multiple quiz blocks
        return mapReadingComprehensionToQuizzes(content);
        
      case 'speaking_practice':
        return [mapSpeakingPracticeToSpeaking(content)];
        
      case 'speech_practice_v2':
        return [mapSpeechPracticeV2(content)];
        
      case 'dialogue':
        return [mapDialogue(content)];
        
      case 'celebration':
        return [mapCelebrationToSummary(content)];
        
      default:
        console.warn('[BlockMapper] Unknown block type:', type);
        // Return a fallback grammar block with the raw content
        return [{
          id: generateBlockId(),
          type: 'grammar',
          title: `Unknown: ${type}`,
          description: JSON.stringify(content, null, 2),
          examples: [],
        }];
    }
  } catch (err) {
    console.error('[BlockMapper] Failed to map block:', type, err);
    return [];
  }
}

/**
 * Map a full R2 lesson to app LessonData format
 */
export function mapR2LessonToAppLesson(r2Lesson: R2Lesson): LessonData {
  // Sort blocks by order
  const sortedBlocks = [...r2Lesson.blocks].sort((a, b) => a.order - b.order);
  
  // Map all blocks, flattening the array (some blocks become multiple)
  const appBlocks: LessonBlock[] = sortedBlocks.flatMap(block => 
    mapR2BlockToAppBlocks(block)
  );
  
  // Add a summary block at the end if not present
  const hasSummary = appBlocks.some(b => b.type === 'summary');
  if (!hasSummary && appBlocks.length > 0) {
    appBlocks.push({
      id: generateBlockId(),
      type: 'summary',
      xpEarned: Math.max(50, appBlocks.length * 10),
      repairedWords: [],
    });
  }
  
  console.log('[BlockMapper] Mapped lesson:', {
    id: r2Lesson.id,
    title: r2Lesson.title,
    originalBlocks: r2Lesson.blocks.length,
    mappedBlocks: appBlocks.length,
  });
  
  return {
    id: r2Lesson.id,
    title: r2Lesson.title,
    blocks: appBlocks,
  };
}

/**
 * Map multiple R2 lessons to app format
 */
export function mapR2LessonsToAppLessons(r2Lessons: R2Lesson[]): LessonData[] {
  return r2Lessons.map(mapR2LessonToAppLesson);
}

