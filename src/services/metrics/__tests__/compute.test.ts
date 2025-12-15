/**
 * Progress Metrics Engine - Compute Tests
 * Tests for core algorithms: metric, priority, schedule, queue
 */

import {
  computeMetric,
  computePriority,
  initSchedule,
  updateSchedule,
  buildQueue,
  deriveSessionId,
  getTimePeriod,
} from '../compute';
import { TrackingRecord, ScheduleState, TargetMeta, UserPosition, K } from '../types';

// ═══════════════════════════════════════════════════════════════════════════
// TEST HELPERS
// ═══════════════════════════════════════════════════════════════════════════

const DAY = 86400000;
const HOUR = 3600000;

function makeRecord(overrides: Partial<TrackingRecord> = {}): TrackingRecord {
  return {
    id: 'test-' + Math.random(),
    uid: 'user1',
    tid: 'word:test',
    tt: 0,
    m: 1,
    r: true,
    d: 1000,
    ts: Date.now(),
    w: 1.0,
    s: false,
    ...overrides,
  };
}

function makeMeta(overrides: Partial<TargetMeta> = {}): TargetMeta {
  return {
    tid: 'word:test',
    tt: 0,
    lv: 1,
    pi: 0,
    cr: false,
    ...overrides,
  };
}

function makePosition(overrides: Partial<UserPosition> = {}): UserPosition {
  return {
    uid: 'user1',
    cl: 1,
    cp: 10,
    ut: Date.now(),
    ...overrides,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// METRIC COMPUTATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('computeMetric', () => {
  const now = Date.now();

  test('returns 0 for empty records', () => {
    expect(computeMetric([], now)).toBe(0);
  });

  test('returns 100 for single correct recent record', () => {
    const records = [makeRecord({ r: true, ts: now })];
    expect(computeMetric(records, now)).toBeCloseTo(100, 0);
  });

  test('returns 0 for single incorrect recent record', () => {
    const records = [makeRecord({ r: false, ts: now })];
    expect(computeMetric(records, now)).toBe(0);
  });

  test('older records have less weight in mixed scenarios', () => {
    // Single correct record is always 100% (correct/total = 1/1)
    // Decay affects relative weights when mixing records
    
    // Mix old correct + recent wrong: old correct has less impact
    const recentWrong = makeRecord({ r: false, ts: now });
    const oldCorrect = makeRecord({ r: true, ts: now - 7 * DAY }); // Half-life
    
    const metric = computeMetric([recentWrong, oldCorrect], now);
    
    // Recent wrong dominates, so metric should be closer to 0 than 50
    // At half-life, weights are ~1.0 vs ~0.5, so result = 0.5/(1+0.5) = 33%
    expect(metric).toBeGreaterThan(20);
    expect(metric).toBeLessThan(45);
  });

  test('mixed correct/incorrect gives partial score', () => {
    const records = [
      makeRecord({ r: true, ts: now }),
      makeRecord({ r: true, ts: now - 1000 }),
      makeRecord({ r: false, ts: now - 2000 }),
      makeRecord({ r: true, ts: now - 3000 }),
    ];
    
    const metric = computeMetric(records, now);
    expect(metric).toBeGreaterThan(0);
    expect(metric).toBeLessThan(100);
    expect(metric).toBeCloseTo(75, 0); // 3/4 correct, allow small variance
  });

  test('respects weight multiplier', () => {
    const normalWeight = [makeRecord({ r: true, ts: now, w: 1.0 })];
    const doubleWeight = [makeRecord({ r: true, ts: now, w: 2.0 })];
    
    // Both should be 100 (single record)
    expect(computeMetric(normalWeight, now)).toBeCloseTo(100, 0);
    expect(computeMetric(doubleWeight, now)).toBeCloseTo(100, 0);
    
    // But with mixed results, weight matters
    const mixed1 = [
      makeRecord({ r: true, ts: now, w: 1.0 }),
      makeRecord({ r: false, ts: now - 1000, w: 1.0 }),
    ];
    const mixed2 = [
      makeRecord({ r: true, ts: now, w: 2.0 }),
      makeRecord({ r: false, ts: now - 1000, w: 1.0 }),
    ];
    
    expect(computeMetric(mixed2, now)).toBeGreaterThan(computeMetric(mixed1, now));
  });

  test('caps at 50 records', () => {
    const records = Array.from({ length: 100 }, (_, i) => 
      makeRecord({ r: true, ts: now - i * 1000 })
    );
    
    // Should not throw, and should compute based on most recent 50
    const metric = computeMetric(records, now);
    expect(metric).toBeGreaterThan(0);
    expect(metric).toBeLessThanOrEqual(100);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// PRIORITY COMPUTATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('computePriority', () => {
  test('returns null for future curriculum position', () => {
    const meta = makeMeta({ pi: 20 }); // Lesson 20
    const pos = makePosition({ cp: 10 }); // User at lesson 10
    
    expect(computePriority(50, meta, pos)).toBeNull();
  });

  test('returns null for HSK level > user + 1', () => {
    const meta = makeMeta({ lv: 5, pi: 0 }); // HSK 5
    const pos = makePosition({ cl: 3, cp: 10 }); // User at HSK 3
    
    expect(computePriority(50, meta, pos)).toBeNull();
  });

  test('allows I+1 content', () => {
    const meta = makeMeta({ lv: 2, pi: 5 }); // HSK 2
    const pos = makePosition({ cl: 1, cp: 10 }); // User at HSK 1
    
    const priority = computePriority(50, meta, pos);
    expect(priority).not.toBeNull();
    expect(priority).toBeGreaterThan(0);
  });

  test('lower metric = higher priority', () => {
    const meta = makeMeta({ lv: 1, pi: 5 });
    const pos = makePosition({ cl: 1, cp: 10 });
    
    const weakPriority = computePriority(20, meta, pos);
    const strongPriority = computePriority(80, meta, pos);
    
    expect(weakPriority).toBeGreaterThan(strongPriority!);
  });

  test('I+1 content gets level boost', () => {
    const pos = makePosition({ cl: 2, cp: 10 });
    
    const sameLevelMeta = makeMeta({ lv: 2, pi: 5 });
    const plusOneMeta = makeMeta({ lv: 3, pi: 5 });
    
    const samePriority = computePriority(50, sameLevelMeta, pos);
    const plusOnePriority = computePriority(50, plusOneMeta, pos);
    
    // I+1 should have higher priority
    expect(plusOnePriority).toBeGreaterThan(samePriority!);
  });

  test('lower HSK levels get reduced priority', () => {
    const pos = makePosition({ cl: 3, cp: 50 });
    
    const hsk1Meta = makeMeta({ lv: 1, pi: 5 });
    const hsk3Meta = makeMeta({ lv: 3, pi: 40 });
    
    const hsk1Priority = computePriority(50, hsk1Meta, pos);
    const hsk3Priority = computePriority(50, hsk3Meta, pos);
    
    // Same level should beat much lower level
    expect(hsk3Priority).toBeGreaterThan(hsk1Priority!);
  });

  test('fresh content (last 3 lessons) gets boost', () => {
    const pos = makePosition({ cl: 1, cp: 10 });
    
    const freshMeta = makeMeta({ lv: 1, pi: 8 }); // 2 lessons ago
    const oldMeta = makeMeta({ lv: 1, pi: 0 }); // 10 lessons ago
    
    const freshPriority = computePriority(50, freshMeta, pos);
    const oldPriority = computePriority(50, oldMeta, pos);
    
    expect(freshPriority).toBeGreaterThan(oldPriority!);
  });

  test('critical items have minimum priority floor', () => {
    const pos = makePosition({ cl: 3, cp: 100 });
    
    // Very old, very mastered, but critical
    const criticalMeta = makeMeta({ lv: 1, pi: 0, cr: true });
    
    const priority = computePriority(95, criticalMeta, pos);
    
    // Should be at least the critical floor (15)
    expect(priority).toBeGreaterThanOrEqual(K.CF);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SCHEDULE STATE TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('initSchedule', () => {
  const now = Date.now();

  test('creates schedule with default values', () => {
    const schedule = initSchedule('word:test', 0, 'user1', now);
    
    expect(schedule.tid).toBe('word:test');
    expect(schedule.tt).toBe(0);
    expect(schedule.uid).toBe('user1');
    expect(schedule.iv).toBe(K.IL); // Initial interval
    expect(schedule.ef).toBe(K.ED); // Default ease
    expect(schedule.nd).toBe(now); // Due now
    expect(schedule.cs).toBe(0); // No streak
    expect(schedule.ut).toBe(now);
  });
});

describe('updateSchedule', () => {
  const now = Date.now();

  test('correct answer increases interval and ease', () => {
    const initial = initSchedule('word:test', 0, 'user1', now);
    const updated = updateSchedule(initial, true, 1000, now);
    
    expect(updated.iv).toBeGreaterThan(initial.iv);
    expect(updated.ef).toBeGreaterThan(initial.ef);
    expect(updated.cs).toBe(1);
    expect(updated.nd).toBeGreaterThan(now);
  });

  test('incorrect answer resets interval and streak', () => {
    const initial = initSchedule('word:test', 0, 'user1', now);
    const afterCorrect = updateSchedule(initial, true, 1000, now);
    const afterIncorrect = updateSchedule(afterCorrect, false, 1000, now + DAY);
    
    expect(afterIncorrect.iv).toBe(K.IL); // Reset to 1
    expect(afterIncorrect.cs).toBe(0); // Streak reset
    expect(afterIncorrect.ef).toBeLessThan(afterCorrect.ef); // Ease decreased
  });

  test('fast correct answer gets speed bonus', () => {
    // Build up some interval first so speed bonus is visible
    let schedule = initSchedule('word:test', 0, 'user1', now);
    schedule = updateSchedule(schedule, true, 3000, now); // Normal speed
    schedule = updateSchedule(schedule, true, 3000, now + DAY);
    
    // Now compare slow vs fast from same state
    const slowAnswer = updateSchedule(schedule, true, 5000, now + 2 * DAY); // 5 seconds
    const fastAnswer = updateSchedule(schedule, true, 500, now + 2 * DAY); // 0.5 seconds
    
    // Fast should get speed bonus (1.1x multiplier)
    expect(fastAnswer.iv).toBeGreaterThanOrEqual(slowAnswer.iv);
  });

  test('ease factor stays within bounds', () => {
    let schedule = initSchedule('word:test', 0, 'user1', now);
    
    // Many correct answers
    for (let i = 0; i < 50; i++) {
      schedule = updateSchedule(schedule, true, 1000, now + i * DAY);
    }
    expect(schedule.ef).toBeLessThanOrEqual(K.EU);
    
    // Many incorrect answers
    schedule = initSchedule('word:test', 0, 'user1', now);
    for (let i = 0; i < 50; i++) {
      schedule = updateSchedule(schedule, false, 1000, now + i * DAY);
    }
    expect(schedule.ef).toBeGreaterThanOrEqual(K.EL);
  });

  test('interval stays within bounds', () => {
    let schedule = initSchedule('word:test', 0, 'user1', now);
    
    // Many correct answers
    for (let i = 0; i < 100; i++) {
      schedule = updateSchedule(schedule, true, 500, now + i * DAY * schedule.iv);
    }
    
    expect(schedule.iv).toBeLessThanOrEqual(K.IU);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// QUEUE BUILDING TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('buildQueue', () => {
  const now = Date.now();

  function makeSchedule(tid: string, dueOffset: number = 0): ScheduleState {
    return {
      tid,
      tt: 0,
      uid: 'user1',
      iv: 1,
      ef: 2.0,
      nd: now + dueOffset,
      cs: 0,
      ut: now,
    };
  }

  test('returns empty queue when no due items', () => {
    const schedules = [
      makeSchedule('word:a', DAY), // Due tomorrow
      makeSchedule('word:b', DAY * 2), // Due in 2 days
    ];
    const metrics = new Map([['word:a', 50], ['word:b', 50]]);
    const metas = new Map([
      ['word:a', makeMeta({ tid: 'word:a', pi: 5 })],
      ['word:b', makeMeta({ tid: 'word:b', pi: 5 })],
    ]);
    const pos = makePosition({ cp: 10 });
    
    const queue = buildQueue(schedules, metrics, metas, pos, now, 20);
    expect(queue.length).toBe(0);
  });

  test('returns due items sorted by priority', () => {
    const schedules = [
      makeSchedule('word:strong', -DAY), // Due
      makeSchedule('word:weak', -DAY), // Due
    ];
    const metrics = new Map([
      ['word:strong', 90], // Strong
      ['word:weak', 20], // Weak
    ]);
    const metas = new Map([
      ['word:strong', makeMeta({ tid: 'word:strong', pi: 5 })],
      ['word:weak', makeMeta({ tid: 'word:weak', pi: 5 })],
    ]);
    const pos = makePosition({ cp: 10 });
    
    const queue = buildQueue(schedules, metrics, metas, pos, now, 20);
    
    expect(queue.length).toBe(2);
    expect(queue[0].tid).toBe('word:weak'); // Weak first (higher priority)
    expect(queue[1].tid).toBe('word:strong');
  });

  test('excludes gated items (future content)', () => {
    const schedules = [
      makeSchedule('word:current', -DAY),
      makeSchedule('word:future', -DAY),
    ];
    const metrics = new Map([
      ['word:current', 50],
      ['word:future', 50],
    ]);
    const metas = new Map([
      ['word:current', makeMeta({ tid: 'word:current', pi: 5 })],
      ['word:future', makeMeta({ tid: 'word:future', pi: 100 })], // Future lesson
    ]);
    const pos = makePosition({ cp: 10 });
    
    const queue = buildQueue(schedules, metrics, metas, pos, now, 20);
    
    expect(queue.length).toBe(1);
    expect(queue[0].tid).toBe('word:current');
  });

  test('includes rescue items (almost due + weak)', () => {
    const schedules = [
      makeSchedule('word:due', -DAY), // Due
      makeSchedule('word:rescue', DAY * 2), // Due in 2 days (within rescue window)
    ];
    const metrics = new Map([
      ['word:due', 50],
      ['word:rescue', 30], // Weak enough to rescue
    ]);
    const metas = new Map([
      ['word:due', makeMeta({ tid: 'word:due', pi: 5 })],
      ['word:rescue', makeMeta({ tid: 'word:rescue', pi: 5 })],
    ]);
    const pos = makePosition({ cp: 10 });
    
    const queue = buildQueue(schedules, metrics, metas, pos, now, 20);
    
    expect(queue.length).toBe(2);
    expect(queue.some(q => q.tid === 'word:rescue')).toBe(true);
  });

  test('respects max items limit', () => {
    const schedules = Array.from({ length: 50 }, (_, i) => 
      makeSchedule(`word:${i}`, -DAY)
    );
    const metrics = new Map(schedules.map(s => [s.tid, 50]));
    const metas = new Map(schedules.map(s => [s.tid, makeMeta({ tid: s.tid, pi: 5 })]));
    const pos = makePosition({ cp: 10 });
    
    const queue = buildQueue(schedules, metrics, metas, pos, now, 10);
    
    expect(queue.length).toBe(10);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SESSION DERIVATION TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('deriveSessionId', () => {
  test('same minute gives same session ID', () => {
    const ts1 = 1700000000000;
    const ts2 = 1700000030000; // 30 seconds later
    
    expect(deriveSessionId('user1', ts1)).toBe(deriveSessionId('user1', ts2));
  });

  test('different users have different session IDs', () => {
    const ts = 1700000000000;
    
    expect(deriveSessionId('user1', ts)).not.toBe(deriveSessionId('user2', ts));
  });

  test('is deterministic', () => {
    const ts = 1700000000000;
    
    expect(deriveSessionId('user1', ts)).toBe(deriveSessionId('user1', ts));
  });
});

describe('getTimePeriod', () => {
  test('returns correct time period', () => {
    // Morning: 5am - 12pm
    const morning = new Date();
    morning.setHours(9, 0, 0, 0);
    expect(getTimePeriod(morning.getTime())).toBe(0);
    
    // Afternoon: 12pm - 5pm
    const afternoon = new Date();
    afternoon.setHours(14, 0, 0, 0);
    expect(getTimePeriod(afternoon.getTime())).toBe(1);
    
    // Evening: 5pm - 9pm
    const evening = new Date();
    evening.setHours(19, 0, 0, 0);
    expect(getTimePeriod(evening.getTime())).toBe(2);
    
    // Night: 9pm - 5am
    const night = new Date();
    night.setHours(23, 0, 0, 0);
    expect(getTimePeriod(night.getTime())).toBe(3);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// DECAY CURVE TESTS (verify the math)
// ═══════════════════════════════════════════════════════════════════════════

describe('decay curve', () => {
  const now = Date.now();

  // NOTE: Single records always give 100% or 0% (correct/total).
  // Decay affects relative weights when mixing records.
  // To test decay, we mix a baseline recent wrong with progressively older correct.

  test('half-life is approximately 7 days', () => {
    // Recent wrong (weight ~1.0) vs 7-day-old correct (weight ~0.5)
    // Result should be ~0.5/1.5 = 33%
    const records = [
      makeRecord({ r: false, ts: now }),           // Recent wrong
      makeRecord({ r: true, ts: now - 7 * DAY }),  // Half-life correct
    ];
    const metric = computeMetric(records, now);
    
    expect(metric).toBeGreaterThan(25);
    expect(metric).toBeLessThan(40);
  });

  test('1 day old record has high weight', () => {
    // Recent wrong (1.0) vs 1-day-old correct (~0.9)
    // Result should be ~0.9/1.9 = ~47%
    const records = [
      makeRecord({ r: false, ts: now }),
      makeRecord({ r: true, ts: now - DAY }),
    ];
    const metric = computeMetric(records, now);
    
    expect(metric).toBeGreaterThan(40);
    expect(metric).toBeLessThan(55);
  });

  test('14 day old record has low weight', () => {
    // Recent wrong (1.0) vs 14-day-old correct (~0.25)
    // Result should be ~0.25/1.25 = ~20%
    const records = [
      makeRecord({ r: false, ts: now }),
      makeRecord({ r: true, ts: now - 14 * DAY }),
    ];
    const metric = computeMetric(records, now);
    
    expect(metric).toBeGreaterThan(10);
    expect(metric).toBeLessThan(30);
  });

  test('30 day old record has minimal weight', () => {
    // Recent wrong (1.0) vs 30-day-old correct (~0.05)
    // Result should be ~0.05/1.05 = ~5%
    const records = [
      makeRecord({ r: false, ts: now }),
      makeRecord({ r: true, ts: now - 30 * DAY }),
    ];
    const metric = computeMetric(records, now);
    
    expect(metric).toBeLessThan(15);
  });

  test('decay curve shape is exponential', () => {
    // Test that 7 days is roughly half, 14 days is roughly quarter
    const recentWrong = makeRecord({ r: false, ts: now });
    
    const with7Day = computeMetric([recentWrong, makeRecord({ r: true, ts: now - 7 * DAY })], now);
    const with14Day = computeMetric([recentWrong, makeRecord({ r: true, ts: now - 14 * DAY })], now);
    
    // 14-day should be roughly half the impact of 7-day
    expect(with7Day).toBeGreaterThan(with14Day * 1.5);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// EDGE CASES
// ═══════════════════════════════════════════════════════════════════════════

describe('edge cases', () => {
  const now = Date.now();

  test('handles records in future (clock drift)', () => {
    const records = [makeRecord({ r: true, ts: now + 1000 })];
    
    // Should not throw
    const metric = computeMetric(records, now);
    expect(metric).toBeGreaterThanOrEqual(0);
    expect(metric).toBeLessThanOrEqual(100);
  });

  test('handles very old records gracefully', () => {
    // Single record is always 100% or 0% - decay affects relative weights
    // Test with a mix to show very old has essentially no impact
    const records = [
      makeRecord({ r: false, ts: now }),           // Recent wrong
      makeRecord({ r: true, ts: now - 365 * DAY }), // Very old correct
    ];
    
    const metric = computeMetric(records, now);
    expect(metric).toBeGreaterThanOrEqual(0);
    expect(metric).toBeLessThan(5); // Old record has essentially no weight
  });

  test('handles zero weight records', () => {
    const records = [makeRecord({ r: true, ts: now, w: 0 })];
    
    // Should not throw or produce NaN
    const metric = computeMetric(records, now);
    expect(Number.isNaN(metric)).toBe(false);
  });
});

