# Speech Practice - Implementation Plan

## Overview

On-device speech recognition for Chinese pronunciation practice using **audio-to-audio matching** against pre-generated ElevenLabs recordings.

### Key Insight
We don't need speech-to-text. We compare the user's audio directly against the "ground truth" ElevenLabs recording using signal processing techniques.

### Status: 🧪 Beta Feature
This will launch as a beta feature with appropriate warnings, similar to Handwriting Practice.

---

## Key Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Scoring display** | Percentage (0-100%) | Same as handwriting - more informative than pass/fail |
| **Timestamp creation** | Portal waveform tool | Manual marking in web portal for accuracy |
| **Tone sandhi** | Store actual spoken tones | Portal handles 3+3→2+3 rules, sends correct data |
| **Low confidence** | Soft fail: "try again" | Don't frustrate users with uncertain scores |
| **Feature gate** | Beta warning dialog | Set expectations, collect feedback |
| **Start simple** | Single words first | Easier to score, build up to sentences |
| **Pitch detection** | Pure JS implementation | Avoid library compatibility issues |

---

## Technical Approach

### Core Algorithm

```
1. User hears ElevenLabs pronunciation (the target)
2. User records their attempt
3. Extract features from both audio files:
   - Pitch contour (F0) → captures tones
   - MFCCs → captures overall sound quality
   - Energy envelope → captures rhythm
4. Align using Dynamic Time Warping (DTW)
5. Calculate similarity scores
6. Highlight problem areas in the sentence
```

### Why This Works for Chinese

Chinese is **tonal** - what matters is the **pitch contour shape**, not absolute pitch:

| Tone | Pattern | Shape |
|------|---------|-------|
| 1st | High flat | ― |
| 2nd | Rising | ／ |
| 3rd | Dipping | ∨ |
| 4th | Falling | ＼ |
| Neutral | Light/short | · |

A deep male voice and high female voice saying "mā" correctly will have:
- Different absolute pitches
- **Same relative contour** (flat/high)

We compare **normalized pitch contours** - speaker-independent!

---

## ⚠️ Known Risks & Mitigations

### Technical Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Library compatibility** (meyda/pitchfinder) | High | High | Build pure JS fallback - don't rely on Web Audio libs |
| **Tone 2/3 confusion** | High | Medium | Wider tolerance threshold, accept "close enough" |
| **Segment splitting** | Medium | High | Require timestamps from portal - don't auto-detect |
| **Tone sandhi** | High | Medium | Portal pre-computes actual tones, not written |
| **Slow on old devices** | Medium | Medium | Progressive enhancement, show loading state |
| **Pitch detection in noise** | Medium | Medium | Soft fail + "try in quiet environment" message |

### UX Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **False negatives** (says wrong when right) | Medium | High | Err on lenient side - better to accept 80% correct |
| **Threshold tuning** | High | Medium | Start lenient, tighten based on user feedback |
| **ElevenLabs quality** | Low | Medium | QA review of generated audio in portal |

### Confidence Levels

| Aspect | Confidence |
|--------|------------|
| Basic flow works | 90% ✅ |
| Catches obvious errors | 85% ✅ |
| Catches subtle errors | 50% ⚠️ |
| Works offline | 95% ✅ |
| Users find it useful | 70% ⚠️ |

---

## Portal: Timestamp Tool

### Overview

The web portal needs a tool to mark word boundaries on ElevenLabs audio files.

### UI Design

```
┌─────────────────────────────────────────────────────────────────┐
│  🎵 Speech Content Editor                                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Audio: 你好吗.mp3                              [▶️ Play] [⏸️]   │
│                                                                  │
│  ▁▂▃▅▇█▇▅▃▂▁▁▂▃▅▇█▇▅▃▂▁▁▂▃▅▆▇▆▅▃▂▁                              │
│  |<--- 你 --->|<--- 好 --->|<--- 吗 --->|                        │
│  0ms         400ms        800ms        1100ms                   │
│                                                                  │
│  💡 Click on waveform to add/move markers                        │
│                                                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Segments:                                                       │
│  ┌────────┬─────────┬──────────┬──────────┬─────────────────┐   │
│  │ Word   │ Pinyin  │ Written  │ Actual   │ Time Range      │   │
│  ├────────┼─────────┼──────────┼──────────┼─────────────────┤   │
│  │ 你     │ nǐ      │ Tone 3   │ Tone 2 ⚠️│ 0ms - 400ms     │   │
│  │ 好     │ hǎo     │ Tone 3   │ Tone 3   │ 400ms - 800ms   │   │
│  │ 吗     │ ma      │ Neutral  │ Neutral  │ 800ms - 1100ms  │   │
│  └────────┴─────────┴──────────┴──────────┴─────────────────┘   │
│                                                                  │
│  ⚠️ Sandhi detected: 你 (tone 3→2 before tone 3)                 │
│                                                                  │
│  [Auto-detect Sandhi]  [Preview Segments]  [💾 Save]            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Portal Features Required

1. **Waveform visualization** - Use `wavesurfer.js` library
2. **Click-to-mark** - Add markers by clicking on waveform
3. **Drag to adjust** - Fine-tune marker positions
4. **Auto-fill pinyin/tones** - From character data (already have this)
5. **Sandhi detection** - Auto-apply tone sandhi rules
6. **Manual override** - Allow editing actual tones if ElevenLabs differs
7. **Preview playback** - Play individual segments to verify
8. **Export JSON** - Save timestamps with audio metadata

### Sandhi Rules to Auto-Apply

| Rule | Pattern | Result | Example |
|------|---------|--------|---------|
| 3+3 → 2+3 | Two tone 3s | First becomes tone 2 | 你好 nǐ hǎo → ní hǎo |
| 不 (bù) | Before tone 4 | Becomes tone 2 | 不是 bù shì → bú shì |
| 一 (yī) | Before tone 4 | Becomes tone 2 | 一个 yī gè → yí gè |
| 一 (yī) | Before tone 1/2/3 | Becomes tone 4 | 一天 yī tiān → yì tiān |

### Output Data Format

```typescript
interface SpeechContentWithTimestamps {
  id: string;
  text: string;                    // "你好吗"
  pinyin: string;                  // "nǐ hǎo ma"
  audioUri: string;                // "lessons/hsk1/audio/ni-hao-ma.mp3"
  audioDuration: number;           // 1100 (ms)
  segments: {
    word: string;                  // "你"
    pinyin: string;                // "nǐ"
    writtenTone: 1 | 2 | 3 | 4 | 0;  // 3 (what's written)
    actualTone: 1 | 2 | 3 | 4 | 0;   // 2 (what's spoken - sandhi applied)
    startMs: number;               // 0
    endMs: number;                 // 400
  }[];
}
```

---

## Architecture

### File Structure

```
src/
├── components/
│   └── speech/
│       ├── SpeechPracticeSession.tsx   # Main practice flow
│       ├── SpeechBetaWarning.tsx       # Beta feature warning dialog
│       ├── AudioPlayback.tsx           # Play ElevenLabs sample
│       ├── RecordButton.tsx            # Record user audio
│       ├── WaveformDisplay.tsx         # Visual feedback
│       ├── ToneResultDisplay.tsx       # Show correct/incorrect tones
│       └── SpeechScoreDisplay.tsx      # Final score screen (percentage)
│
├── services/
│   └── speech/
│       ├── index.ts                    # Public exports
│       ├── audio-recorder.ts           # expo-av recording wrapper
│       ├── audio-features.ts           # MFCC, pitch extraction (PURE JS)
│       ├── pitch-detector.ts           # F0 detection for tones (PURE JS)
│       ├── audio-matcher.ts            # DTW + similarity (PURE JS)
│       ├── tone-classifier.ts          # Classify tone from pitch
│       └── speech-scorer.ts            # Final score calculation
│
├── screens/
│   └── SpeechPracticeScreen.tsx        # Entry point (like WritingPracticeScreen)
│
└── types/
    └── speech.ts                       # TypeScript interfaces
```

### Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                     SpeechPracticeSession                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │ ElevenLabs   │    │    User      │    │   Compare    │      │
│  │   Audio      │───▶│  Recording   │───▶│   & Score    │      │
│  │ (reference)  │    │  (attempt)   │    │              │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│         │                   │                   │                │
│         ▼                   ▼                   ▼                │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │   Extract    │    │   Extract    │    │   Display    │      │
│  │   Features   │    │   Features   │    │   Results    │      │
│  │ (pitch,MFCC) │    │ (pitch,MFCC) │    │ (% + words)  │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Dependencies

### Approach: Pure JS (Recommended)

To avoid React Native compatibility issues, implement core algorithms in pure JS:

```
audio-features.ts    (~200 lines) - MFCC extraction
pitch-detector.ts    (~100 lines) - Autocorrelation pitch detection
audio-matcher.ts     (~50 lines)  - DTW algorithm
```

**Total: ~350 lines** - no external dependencies for core audio processing.

### Required Dependencies

```json
{
  "dependencies": {
    "expo-av": "~15.0.x"    // Already in Expo - audio recording/playback
  }
}
```

### Optional (If Pure JS is too slow)

```json
{
  "dependencies": {
    "meyda": "^5.x",                // MFCC extraction (~50KB)
    "pitchfinder": "^2.x",          // Pitch detection (~20KB)
    "dynamic-time-warping": "^1.x"  // DTW algorithm (~10KB)
  }
}
```

⚠️ **Note:** These may have Web Audio API dependencies that don't work in React Native. Test thoroughly before relying on them.

---

## Types Definition

```typescript
// types/speech.ts

export interface SpeechSegment {
  word: string;
  pinyin: string;
  writtenTone: 1 | 2 | 3 | 4 | 0;  // What's written
  actualTone: 1 | 2 | 3 | 4 | 0;   // What's spoken (sandhi applied)
  startMs: number;
  endMs: number;
}

export interface SpeechContent {
  id: string;
  text: string;              // "你好吗"
  pinyin: string;            // "nǐ hǎo ma"
  segments: SpeechSegment[];
  audioUri: string;          // Full ElevenLabs audio
  audioDuration: number;     // ms
}

export interface ToneResult {
  segmentIndex: number;
  word: string;
  expectedTone: number;      // actualTone from segment
  detectedTone: number;      // What we detected user said
  similarity: number;        // 0-100 pitch match
  isCorrect: boolean;
}

export interface SpeechResult {
  content: SpeechContent;
  overallScore: number;      // 0-100 (displayed as percentage!)
  toneScore: number;         // 0-100
  rhythmScore: number;       // 0-100
  toneResults: ToneResult[];
  userAudioUri: string;
  timeMs: number;
  confidence: 'high' | 'medium' | 'low';  // For soft fail logic
}

export interface PitchContour {
  times: number[];           // Timestamps
  frequencies: number[];     // Hz values
  confidence: number[];      // Detection confidence per point
}

export type SpeechPhase = 
  | 'beta-warning'    // Show beta disclaimer
  | 'listening'       // Playing sample
  | 'ready'           // Ready to record
  | 'recording'       // User recording
  | 'processing'      // Analyzing
  | 'results'         // Show score
  | 'soft-fail';      // Low confidence - try again
```

---

## Implementation Phases

### Phase 0: Portal Timestamp Tool (Week 0-1)

**Goal:** Enable content creation in web portal

- [ ] Add waveform visualization (wavesurfer.js)
- [ ] Implement click-to-mark functionality
- [ ] Add segment table editor
- [ ] Implement sandhi auto-detection
- [ ] Export JSON with timestamps
- [ ] Test with 10 sample audio files

**Deliverable:** Can create timestamped speech content in portal

---

### Phase 1: Basic Recording & Playback (Week 1)

**Goal:** User can hear sample and record themselves

- [ ] Set up `expo-av` for recording
- [ ] Create `AudioPlayback` component for ElevenLabs samples
- [ ] Create `RecordButton` with visual feedback
- [ ] Create `SpeechBetaWarning` dialog
- [ ] Basic `SpeechPracticeScreen` UI
- [ ] Test on device (iOS + Android)

**Deliverable:** User can play sample, record, play back their recording

---

### Phase 2: Pitch Detection - Pure JS (Week 2)

**Goal:** Extract pitch contours from audio (no external libs)

- [ ] Implement autocorrelation pitch detection in pure JS
- [ ] Create `PitchContour` extraction from audio buffer
- [ ] Normalize pitch contours (relative, not absolute)
- [ ] Add confidence scoring per pitch point
- [ ] Test with known tones (recorded samples)

**Deliverable:** Can extract pitch contours on-device

---

### Phase 3: Tone Comparison (Week 3)

**Goal:** Compare user tones to reference

- [ ] Implement DTW for time alignment (pure JS)
- [ ] Use timestamps from portal to split into segments
- [ ] Compare pitch contours per segment
- [ ] Classify detected tone (1/2/3/4/neutral)
- [ ] Calculate similarity scores
- [ ] Implement soft-fail for low confidence

**Deliverable:** Per-word tone accuracy with confidence

---

### Phase 4: Full Scoring & UI (Week 4)

**Goal:** Complete practice flow with percentage results

- [ ] Implement `SpeechScoreDisplay` with percentage
- [ ] Show which words were correct/incorrect
- [ ] Show detected vs expected tone
- [ ] Implement soft-fail UI ("We couldn't catch that")
- [ ] "Try again" functionality
- [ ] Save results for analytics
- [ ] Polish UI/animations

**Deliverable:** Complete speech practice beta

---

## Scoring Algorithm

### Per-Segment Score

```typescript
function scoreSegment(
  userPitch: PitchContour,
  referencePitch: PitchContour,
  expectedTone: number
): ToneResult {
  // 1. Check confidence - do we have good pitch data?
  const avgConfidence = average(userPitch.confidence);
  if (avgConfidence < 0.5) {
    return { confidence: 'low', ... }; // Trigger soft fail
  }
  
  // 2. Normalize both contours to same length using DTW
  const aligned = alignWithDTW(userPitch, referencePitch);
  
  // 3. Calculate pitch contour similarity
  const similarity = cosineSimilarity(aligned.user, aligned.reference);
  
  // 4. Classify the user's tone
  const detectedTone = classifyTone(userPitch);
  
  // 5. Determine if correct (lenient threshold)
  const isCorrect = detectedTone === expectedTone || similarity > 0.65;
  
  return {
    expectedTone,
    detectedTone,
    similarity: Math.round(similarity * 100),
    isCorrect,
  };
}
```

### Overall Score (Percentage)

```typescript
function calculateOverallScore(toneResults: ToneResult[]): SpeechResult {
  // Check for low confidence - trigger soft fail
  const lowConfidenceCount = toneResults.filter(r => r.confidence === 'low').length;
  if (lowConfidenceCount > toneResults.length * 0.3) {
    return { confidence: 'low', ... }; // Soft fail
  }
  
  const weights = {
    toneAccuracy: 0.6,    // Most important for Chinese
    similarity: 0.3,      // Overall pitch match
    rhythm: 0.1,          // Timing/pacing
  };
  
  const toneAccuracy = toneResults.filter(r => r.isCorrect).length / toneResults.length;
  const avgSimilarity = average(toneResults.map(r => r.similarity)) / 100;
  
  const overallScore = Math.round(
    (toneAccuracy * weights.toneAccuracy +
     avgSimilarity * weights.similarity +
     rhythmScore * weights.rhythm) * 100
  );
  
  return {
    overallScore,  // Display as "78%"
    confidence: overallScore > 50 ? 'high' : 'medium',
    ...
  };
}
```

---

## UI/UX Design

### Beta Warning Dialog

```
┌────────────────────────────────────────┐
│                                        │
│         🧪 Speech Practice             │
│              (Beta)                    │
│                                        │
│  This feature is in early testing.     │
│                                        │
│  • Accuracy may vary                   │
│  • Works best in quiet environments    │
│  • We're improving based on feedback!  │
│                                        │
│  [Got it, let's try!]                  │
│                                        │
└────────────────────────────────────────┘
```

### Practice Flow

```
┌─────────────────────────────────────────┐
│  [X]              1/5              [⚙]  │  ← Same header as other practice
├─────────────────────────────────────────┤
│                                         │
│            你好吗                        │  ← Character display
│          nǐ hǎo ma                      │  ← Pinyin with tone marks
│                                         │
├─────────────────────────────────────────┤
│                                         │
│         [▶️ Play Sample]                │  ← Hear ElevenLabs
│                                         │
│     ════════════════════════            │  ← Waveform visualization
│                                         │
│            🎤                           │  ← Big record button
│      [Hold to Record]                   │
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  💡 Listen carefully to the tones       │
│                                         │
└─────────────────────────────────────────┘
```

### Results Display (Percentage)

```
┌─────────────────────────────────────────┐
│                                         │
│              Great Job!                 │
│                                         │
│                78%                      │  ← Percentage score
│             ▓▓▓▓▓▓▓▓░░                  │  ← Progress bar
│                                         │
├─────────────────────────────────────────┤
│                                         │
│   你        好        吗                 │
│   92%       58%       95%               │  ← Per-word percentage
│   ✅        ⚠️        ✅                 │
│   tone 2    tone 2→3  neutral           │  ← Detected vs expected
│                                         │
├─────────────────────────────────────────┤
│                                         │
│  [🔄 Try Again]        [Continue →]     │
│                                         │
└─────────────────────────────────────────┘
```

### Soft Fail Screen

```
┌─────────────────────────────────────────┐
│                                         │
│          Hmm, let's try again           │
│                                         │
│   We couldn't quite catch that.         │
│                                         │
│   💡 Tips:                              │
│   • Find a quieter environment          │
│   • Hold the phone closer               │
│   • Speak a bit louder                  │
│                                         │
│  [🎤 Try Again]    [Skip →]             │
│                                         │
└─────────────────────────────────────────┘
```

---

## Performance Considerations

### Audio Processing

| Operation | Time (est.) | Notes |
|-----------|-------------|-------|
| Load audio | ~50ms | Read from file |
| Pitch extraction | ~200ms | For 3-second audio |
| DTW alignment | ~50ms | Efficient algorithm |
| Scoring | ~10ms | Simple math |
| **Total** | **~300ms** | Fast enough for instant feedback |

### Memory Usage

- Audio buffer: ~500KB for 5-second recording
- Pitch data: ~10KB
- Processing overhead: ~1MB peak

**Conclusion:** Runs smoothly on any modern device

---

## Future Improvements

### V2 Features

- [ ] Word-level retry (re-record just one word)
- [ ] Slow-motion playback
- [ ] Side-by-side waveform comparison
- [ ] Pitch visualization overlay
- [ ] Difficulty levels (stricter thresholds)
- [ ] Sentence-level practice (after single words work well)

### V3 Features

- [ ] MFCC comparison for consonant sounds
- [ ] Cloud fallback for detailed analysis (optional)
- [ ] Record and share with tutor
- [ ] Spaced repetition for problem words/tones

### ML Enhancement (Future)

- [ ] Train tone classifier on user data
- [ ] Personalized threshold adjustment
- [ ] Detect common error patterns

---

## Success Metrics

| Metric | Target | Notes |
|--------|--------|-------|
| Tone detection accuracy | >80% | Lenient to avoid frustration |
| False positive rate | <5% | Don't say wrong when right! |
| False negative rate | <20% | Okay to miss some errors |
| Processing time | <500ms | |
| Offline capability | 100% | |
| Soft fail rate | <15% | Most recordings should score |
| User satisfaction | "Useful for practice" | Not "as good as HelloChinese" |

---

## Resolved Questions

| Question | Decision |
|----------|----------|
| ~~Segment timestamps: backend or device?~~ | **Portal** - manual marking with waveform tool |
| ~~Minimum recording length?~~ | Use segment duration from timestamps |
| ~~Background noise handling?~~ | **Soft fail** with helpful tips |
| ~~Retry UX?~~ | Whole sentence for V1, per-word in V2 |
| ~~Pass/fail or percentage?~~ | **Percentage** (like handwriting) |
| ~~Tone sandhi?~~ | **Portal handles** - stores actualTone |

---

## References

- [Pitch Detection Algorithms](https://github.com/peterkhayes/pitchfinder)
- [MFCC Explanation](https://en.wikipedia.org/wiki/Mel-frequency_cepstrum)
- [Dynamic Time Warping](https://en.wikipedia.org/wiki/Dynamic_time_warping)
- [Chinese Tone Patterns](https://en.wikipedia.org/wiki/Standard_Chinese_phonology#Tones)
- [Wavesurfer.js](https://wavesurfer-js.org/) - For portal waveform visualization
