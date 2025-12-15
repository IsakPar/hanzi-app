/**
 * Progress Metrics Engine - P3 Feature Tests
 * Critical Basics Floor, Time-of-Day, Stretch Mode, AI Hooks
 */

import {
  computeMetric,
  computePriority,
  buildQueue,
  getTimePeriod,
} from '../compute';
import { TrackingRecord, ScheduleState, TargetMeta, UserPosition, K } from '../types';

const DAY = 86400000;

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FACTORIES
// ═══════════════════════════════════════════════════════════════════════════

function makeRecord(
  tid: string,
  correct: boolean,
  ts: number
): TrackingRecord {
  return {
    id: `rec-${tid}-${ts}-${Math.random()}`,
    uid: 'user1',
    tid,
    tt: 0,
    m: 1,
    r: correct,
    d: 1500,
    ts,
    w: 1.0,
    s: true,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// CRITICAL BASICS FLOOR TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('P3: Critical Basics Floor', () => {
  const now = Date.now();

  test('critical atoms have minimum priority floor', () => {
    const user: UserPosition = { uid: 'user1', cl: 5, cp: 100, ut: now };

    // Very mastered, very old HSK1 word - but critical
    const criticalMeta: TargetMeta = {
      tid: 'word:nihao',
      tt: 0,
      lv: 1,    // HSK1 (user at HSK5)
      pi: 0,    // Lesson 0 (user at 100)
      cr: true, // CRITICAL
    };

    // Same but not critical
    const normalMeta: TargetMeta = {
      tid: 'word:random',
      tt: 0,
      lv: 1,
      pi: 0,
      cr: false,
    };

    // Very high strength (mastered)
    const strength = 95;

    const criticalPriority = computePriority(strength, criticalMeta, user);
    const normalPriority = computePriority(strength, normalMeta, user);

    // Both should be valid
    expect(criticalPriority).not.toBeNull();
    expect(normalPriority).not.toBeNull();

    // Critical should be at least K.CF (15)
    expect(criticalPriority).toBeGreaterThanOrEqual(K.CF);

    // Normal would be much lower due to low weakness + low weights
    expect(normalPriority!).toBeLessThan(K.CF);

    // Critical beats normal
    expect(criticalPriority).toBeGreaterThan(normalPriority!);
  });

  test('critical floor applies even with 100% strength', () => {
    const user: UserPosition = { uid: 'user1', cl: 5, cp: 100, ut: now };

    const criticalMeta: TargetMeta = {
      tid: 'word:nihao',
      tt: 0,
      lv: 1,
      pi: 0,
      cr: true,
    };

    // Perfect mastery
    const priority = computePriority(100, criticalMeta, user);

    // Without floor: 0 * levelWeight * freshnessWeight = 0
    // With floor: max(0, 15) = 15
    expect(priority).toBeGreaterThanOrEqual(K.CF);
  });

  test('critical atoms surface in queue even when strong', () => {
    const now = Date.now();
    const user: UserPosition = { uid: 'user1', cl: 3, cp: 50, ut: now };

    const metas = new Map<string, TargetMeta>([
      ['word:critical', { tid: 'word:critical', tt: 0, lv: 1, pi: 0, cr: true }],
      ['word:normal', { tid: 'word:normal', tt: 0, lv: 3, pi: 45, cr: false }],
    ]);

    const schedules: ScheduleState[] = [
      { tid: 'word:critical', tt: 0, uid: 'user1', iv: 1, ef: 2.0, nd: now - DAY, cs: 0, ut: now },
      { tid: 'word:normal', tt: 0, uid: 'user1', iv: 1, ef: 2.0, nd: now - DAY, cs: 0, ut: now },
    ];

    // Critical is very strong, normal is medium
    const metrics = new Map([
      ['word:critical', 95],
      ['word:normal', 50],
    ]);

    const queue = buildQueue(schedules, metrics, metas, user, now, 10);

    // Both should be in queue
    expect(queue.length).toBe(2);

    // Normal should be first (weaker + relevant level + fresh)
    // But critical still appears (not filtered out)
    const queueIds = queue.map(q => q.tid);
    expect(queueIds).toContain('word:critical');
    expect(queueIds).toContain('word:normal');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// TIME-OF-DAY ANALYTICS TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('P3: Time-of-Day Analytics', () => {
  test('correctly identifies morning (5am-12pm)', () => {
    const morning5am = new Date();
    morning5am.setHours(5, 0, 0, 0);
    expect(getTimePeriod(morning5am.getTime())).toBe(0);

    const morning11am = new Date();
    morning11am.setHours(11, 59, 0, 0);
    expect(getTimePeriod(morning11am.getTime())).toBe(0);
  });

  test('correctly identifies afternoon (12pm-5pm)', () => {
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    expect(getTimePeriod(noon.getTime())).toBe(1);

    const afternoon4pm = new Date();
    afternoon4pm.setHours(16, 59, 0, 0);
    expect(getTimePeriod(afternoon4pm.getTime())).toBe(1);
  });

  test('correctly identifies evening (5pm-9pm)', () => {
    const evening5pm = new Date();
    evening5pm.setHours(17, 0, 0, 0);
    expect(getTimePeriod(evening5pm.getTime())).toBe(2);

    const evening8pm = new Date();
    evening8pm.setHours(20, 59, 0, 0);
    expect(getTimePeriod(evening8pm.getTime())).toBe(2);
  });

  test('correctly identifies night (9pm-5am)', () => {
    const night9pm = new Date();
    night9pm.setHours(21, 0, 0, 0);
    expect(getTimePeriod(night9pm.getTime())).toBe(3);

    const night2am = new Date();
    night2am.setHours(2, 0, 0, 0);
    expect(getTimePeriod(night2am.getTime())).toBe(3);

    const night4am = new Date();
    night4am.setHours(4, 59, 0, 0);
    expect(getTimePeriod(night4am.getTime())).toBe(3);
  });

  test('boundary conditions', () => {
    // Exact boundaries
    const exactly5am = new Date();
    exactly5am.setHours(5, 0, 0, 0);
    expect(getTimePeriod(exactly5am.getTime())).toBe(0); // Morning starts

    const exactly12pm = new Date();
    exactly12pm.setHours(12, 0, 0, 0);
    expect(getTimePeriod(exactly12pm.getTime())).toBe(1); // Afternoon starts

    const exactly5pm = new Date();
    exactly5pm.setHours(17, 0, 0, 0);
    expect(getTimePeriod(exactly5pm.getTime())).toBe(2); // Evening starts

    const exactly9pm = new Date();
    exactly9pm.setHours(21, 0, 0, 0);
    expect(getTimePeriod(exactly9pm.getTime())).toBe(3); // Night starts
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// STRETCH MODE TESTS (I+2 content)
// ═══════════════════════════════════════════════════════════════════════════

describe('P3: Stretch Mode (Future Feature)', () => {
  const now = Date.now();

  test('I+2 content is gated by default', () => {
    const user: UserPosition = { uid: 'user1', cl: 2, cp: 10, ut: now };

    // HSK4 atom when user is at HSK2 (I+2)
    const stretchMeta: TargetMeta = {
      tid: 'word:stretch',
      tt: 0,
      lv: 4, // HSK4
      pi: 5, // Old lesson
      cr: false,
    };

    const priority = computePriority(50, stretchMeta, user);

    // Should be gated (null)
    expect(priority).toBeNull();
  });

  test('I+1 content is allowed', () => {
    const user: UserPosition = { uid: 'user1', cl: 2, cp: 10, ut: now };

    // HSK3 atom when user is at HSK2 (I+1)
    const iPlusOneMeta: TargetMeta = {
      tid: 'word:iplus1',
      tt: 0,
      lv: 3, // HSK3
      pi: 5,
      cr: false,
    };

    const priority = computePriority(50, iPlusOneMeta, user);

    // Should be allowed
    expect(priority).not.toBeNull();
    expect(priority).toBeGreaterThan(0);
  });

  // Future: Stretch mode would have a flag to allow I+2
  test('documents stretch mode requirement', () => {
    // This test documents what stretch mode would need:
    // 1. UserProgress.stretchMode: boolean
    // 2. computePriority checks if stretchMode && levelDelta <= 2
    // 3. Stretch content gets lower levelWeight (e.g., 0.8 instead of gated)

    const stretchModeSpec = {
      flag: 'UserProgress.stretchMode',
      gateCondition: 'levelDelta > (stretchMode ? 2 : 1)',
      stretchWeight: 0.8,
    };

    expect(stretchModeSpec.flag).toBeDefined();
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// AI INTEGRATION HOOKS TESTS (Future Feature)
// ═══════════════════════════════════════════════════════════════════════════

describe('P3: AI Integration Hooks (Future Feature)', () => {
  const now = Date.now();

  test('can identify weak atoms for AI tutor', () => {
    // Simulate getting atoms that need AI help
    const metrics = new Map([
      ['word:strong', 85],
      ['word:medium', 55],
      ['word:weak', 25],
      ['word:critical', 10],
    ]);

    // Filter atoms needing AI help (below 30)
    const needsAIHelp = [...metrics.entries()]
      .filter(([_, strength]) => strength < 30)
      .map(([atomId]) => atomId);

    expect(needsAIHelp).toContain('word:weak');
    expect(needsAIHelp).toContain('word:critical');
    expect(needsAIHelp).not.toContain('word:strong');
    expect(needsAIHelp).not.toContain('word:medium');
  });

  test('can identify session fatigue patterns', () => {
    // Simulate session with declining performance
    const sessionEvents = [
      { correct: true, ts: now },
      { correct: true, ts: now + 30000 },
      { correct: true, ts: now + 60000 },
      { correct: false, ts: now + 90000 },
      { correct: false, ts: now + 120000 },
      { correct: false, ts: now + 150000 },
    ];

    // Detect fatigue: last 3 events are all wrong
    const last3 = sessionEvents.slice(-3);
    const allWrong = last3.every(e => !e.correct);
    const isFatigued = allWrong;

    expect(isFatigued).toBe(true);

    // AI hook would suggest: "Take a break" or "Switch to easier content"
    const aiSuggestion = isFatigued
      ? 'session_fatigue_detected'
      : 'continue_normal';

    expect(aiSuggestion).toBe('session_fatigue_detected');
  });

  test('documents AI integration requirements', () => {
    // This test documents what AI integration would need:
    const aiIntegrationSpec = {
      hooks: [
        'getWeakAtomsForTutor(userId, limit) -> atomId[]',
        'detectSessionFatigue(sessionEvents) -> boolean',
        'suggestNextAction(userId) -> "continue" | "break" | "easier"',
      ],
      dataNeeded: [
        'Atom strengths (from computeMetric)',
        'Session event history',
        'Time since session start',
        'Consecutive errors count',
      ],
    };

    expect(aiIntegrationSpec.hooks.length).toBe(3);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// OBFUSCATION VERIFICATION
// ═══════════════════════════════════════════════════════════════════════════

describe('P3: Obfuscation', () => {
  test('constants use pre-calculated values', () => {
    // K.L should be pre-calculated (not readable formula)
    expect(K.L).toBeCloseTo(1.1457e-9, 12);

    // Verify it's approximately the correct half-life calculation
    // λ = ln(2) / (7 * 24 * 60 * 60 * 1000)
    const expectedLambda = Math.log(2) / (7 * 24 * 60 * 60 * 1000);
    // Allow small rounding difference in pre-calculated constant
    expect(K.L).toBeCloseTo(expectedLambda, 10);
  });

  test('level weights use lookup table', () => {
    // K.LW should be an array, not if/else
    expect(Array.isArray(K.LW)).toBe(true);
    expect(K.LW.length).toBeGreaterThan(0);

    // Verify expected weights
    expect(K.LW).toContain(0.6);  // Far below
    expect(K.LW).toContain(1.0);  // Same level
    expect(K.LW).toContain(1.15); // I+1
  });

  test('freshness weights use lookup table', () => {
    expect(Array.isArray(K.FW)).toBe(true);
    expect(K.FW.length).toBe(4); // future, fresh, normal, old
  });
});

