# Handwriting Practice - Improvement Roadmap

## Current Hardcoded Values to Extract

### scoring-engine.ts
| Value | Current | Purpose |
|-------|---------|---------|
| Score weights | 30/30/40 (order/direction/accuracy) | How much each factor matters |
| Stroke count penalty | `* 5` per missing/extra stroke | Penalize wrong stroke count |
| Perfect stroke threshold | `>= 80` accuracy | What counts as "perfect" |
| Performance labels | 90/75/60/40 thresholds | "Excellent" → "Nice try" |
| Smart Layer pass | `>= 70` | What counts as "learned" |
| Low accuracy for tips | `< 50` | When to show accuracy tip |

### stroke-matcher.ts
| Value | Current | Purpose |
|-------|---------|---------|
| RESAMPLE_POINTS | 20 | Points to compare per stroke |
| DIRECTION_THRESHOLD | 0.3 | **⚠️ DEFINED BUT NEVER USED** |
| ACCURACY_MAX_DISTANCE | 150 | Max distance for 0% accuracy |

### Animation/UI
| Value | Current | Purpose |
|-------|---------|---------|
| Pulse duration | 1500ms | Highlighting animation |
| Stroke guide duration | 2500ms | Demo animation |
| Auto-submit delay | 400ms | Wait before scoring |
| Canvas stroke width | 16px | User's drawn line |

---

## Suggested Improvements

### Priority 1: Quick Wins

#### 1.1 Configuration File
- [ ] Create `handwriting-config.ts` with all magic numbers
- [ ] Export typed config object
- [ ] Easy tuning without hunting through code

#### 1.2 Fix Unused DIRECTION_THRESHOLD
- [ ] Actually use this constant in `directionsMatch()`
- [ ] Add fuzzy angle matching instead of just adjacent directions

#### 1.3 Sorting by Difficulty (Stroke Count)
- [ ] Add sort options to character selection screen:
  - Default (as loaded)
  - Easiest First (stroke count low → high)
  - Hardest First (stroke count high → low)
  - Alphabetical (by pinyin)

---

### Priority 2: User Value Features

#### 2.1 Difficulty Levels
```
Easy:   Passing = 50, wider accuracy tolerance
Normal: Current values (Passing = 70)
Hard:   Passing = 80, strict accuracy
```
- [ ] Add difficulty selector
- [ ] Store user preference
- [ ] Adjust thresholds accordingly

#### 2.2 User Preferences
- [ ] Strict mode toggle
- [ ] Animation speed control
- [ ] Auto-advance on/off toggle
- [ ] Show/hide direction hints

---

### Priority 3: Smart Enhancements

#### 3.1 Adaptive Scoring
- [ ] HSK 1 characters: More forgiving (simple strokes)
- [ ] HSK 4+ characters: Stricter (complex strokes)
- [ ] Track user's rolling average, adjust passing threshold

#### 3.2 Factor in Speed (Optional)
- [ ] Already tracking `timeMs` but not using it
- [ ] Could bonus/penalize for very slow/fast writing
- [ ] Or just use for analytics, not scoring

#### 3.3 Stroke-Specific Weights
- [ ] Horizontal strokes (一) easier → maybe worth less
- [ ] Hook strokes (乙) harder → worth more
- [ ] Could load weights from character data

---

### Priority 4: Algorithm Improvements

#### 4.1 Better Accuracy Algorithm
- Current: Simple point-to-point matching
- Better: Dynamic Time Warping (DTW) - handles speed variations
- Even better: Consider stroke shape, not just position

#### 4.2 Machine Learning (Future)
- Train a model on good/bad stroke examples
- Could run on-device with TensorFlow Lite
- Would require collecting training data

---

## Notes

- Stroke count is a decent proxy for difficulty but not perfect
  - Some simple characters have many strokes (森 = 12 strokes, just 木×3)
  - Some complex characters have few strokes but tricky proportions
- Current two-pass system works well:
  - Pass 1: Full character visible, learn the shape
  - Pass 2 (Try Again): Individual strokes, build precision

---

## Files Reference

- `src/services/handwriting/scoring-engine.ts` - Score calculation
- `src/services/handwriting/stroke-matcher.ts` - Stroke comparison
- `src/types/handwriting.ts` - Type definitions
- `src/components/handwriting/WritingSession.tsx` - Practice flow
- `src/screens/WritingPracticeScreen.tsx` - Selection & UI

