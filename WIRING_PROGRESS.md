# Mobile App Wiring Progress

> **Status**: Implementation complete. Manual testing pending.

---

## What's Been Built

### 1. Smart Layer (Metrics Engine)
Offline-first learning intelligence engine.

| Feature | Status |
|---------|--------|
| Event tracking (`TrackingRecord`) | ✅ |
| Recency-weighted strength (0-100) | ✅ |
| SM-2 spaced repetition | ✅ |
| Curriculum-aware priority (I+1) | ✅ |
| MCQ graduated scoring (1-4 attempts) | ✅ |
| Study queue generation | ✅ |
| SQLite persistence | ✅ |

**Tests**: 87 passing

---

### 2. Content System
Download and cache HSK levels for offline use.

| Feature | Status |
|---------|--------|
| HSK level download | ✅ |
| SQLite vocabulary cache | ✅ |
| SQLite lesson cache | ✅ |
| Practice data (slots + alternatives) | ✅ |
| Word resolver (ID → PracticeWord) | ✅ |
| MCQ option generation | ✅ |

**Tests**: 27 passing

---

### 3. Queue Builders
Generate word lists for different practice modes.

| Mode | Logic | Status |
|------|-------|--------|
| **Learn** | Smart Layer mix (new + weak + review) | ✅ |
| **Review** | SRS due items only | ✅ |
| **Test** | Random 50 from learned words | ✅ |
| **Lesson** | Core + alternatives + connected | ✅ |

**Tests**: 27 passing

---

### 4. Practice Session Wiring
Connect UI to Smart Layer and content.

| Component | Status |
|-----------|--------|
| `usePracticeQueue` hook | ✅ |
| `FlashcardMode` result handling | ✅ |
| `QuizModeNew` MCQ attempts | ✅ |
| `TypingMode` result handling | ✅ |
| `PracticeSession` orchestration | ✅ |
| ContentProvider in App.tsx | ✅ |

**Tests**: 162 passing

---

### 5. Practice by Lesson UI
Gated lesson practice with +3 lookahead.

| Feature | Status |
|---------|--------|
| Vertical list (max 4 visible) | ✅ |
| +3 lookahead rule | ✅ |
| Status indicators (✓, Current, Preview) | ✅ |
| Pagination ("Earlier lessons") | ✅ |
| Total word count (core + alts + connected) | ✅ |
| Unlock CTA ("Go to Lessons") | ✅ |

**Tests**: 18 passing

---

## Backend Integration Points

| Endpoint | Purpose | Status |
|----------|---------|--------|
| `GET /curriculum/hsk/:level/download` | Full HSK level with practiceData | ✅ Updated |
| `GET /curriculum/hsk/:level/version` | Version check for sync | ✅ Exists |
| `GET /lessons/:id/export` | Lesson with slots/alternatives | ✅ Exists |

---

## Test Summary

```
Test Suites: 18 passed
Tests:       355 passed
```

**New tests added:**
- `downloader.test.ts` - 19 tests (download, version check, sync)
- `due-items.test.ts` - 15 tests (SRS due items query)
- `ContentContext.test.tsx` - Full React context provider tests

---

## What's NOT Done Yet

| Item | Notes |
|------|-------|
| Manual testing | Pending full walkthrough |
| MetricsProvider wiring | Need to add to App.tsx |
| Cloud sync | Events sync to backend |
| Error boundaries | Graceful failure handling |
| Loading states polish | Skeleton screens, etc. |

---

## Next Steps

1. **Manual test** the full flow in simulator
2. Wire `MetricsProvider` to App.tsx (if not already)
3. Test HSK download → practice flow
4. Iron out any UI/UX issues
5. Implement cloud sync (P2)

---

## File Map

```
src/
├── context/
│   ├── ContentContext.tsx     # Content download & cache
│   └── MetricsContext.tsx     # Smart Layer provider
├── hooks/
│   └── usePracticeQueue.ts    # Queue + resolver integration
├── services/
│   ├── content/
│   │   ├── cache.ts           # SQLite content cache
│   │   ├── downloader.ts      # HSK level fetcher
│   │   ├── resolver.ts        # ID → PracticeWord
│   │   └── types.ts           # Content types
│   ├── metrics/
│   │   ├── compute.ts         # Strength & SRS algorithms
│   │   ├── engine.ts          # Public API
│   │   ├── storage.ts         # SQLite persistence
│   │   └── types.ts           # Obfuscated types
│   └── vocabulary/
│       └── queue-builders.ts  # Learn/Review/Test/Lesson queues
├── components/vocabulary/
│   ├── LessonIntegration.tsx  # Practice by Lesson UI
│   ├── PracticeSession.tsx    # Session orchestrator
│   └── practice/
│       ├── FlashcardMode.tsx
│       ├── QuizModeNew.tsx
│       └── TypingMode.tsx
└── App.tsx                    # ContentProvider wrapped
```

---

*Last updated: Dec 2024*

