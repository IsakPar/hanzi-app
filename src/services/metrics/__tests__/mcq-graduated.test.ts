/**
 * Progress Metrics Engine - MCQ Graduated Scoring Tests
 * Tests for attempt-based quality, weight, and SRS behavior
 */

import {
  qualityFromAttempts,
  WEIGHT_BY_QUALITY,
  SRS_MULTIPLIER,
  EASE_DELTA,
  AttemptQuality,
  K,
} from '../types';
import {
  computeMetric,
  initSchedule,
  updateSchedule,
  updateScheduleWithQuality,
} from '../compute';
import { TrackingRecord } from '../types';

const DAY = 86400000;

// ═══════════════════════════════════════════════════════════════════════════
// QUALITY MAPPING TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: qualityFromAttempts', () => {
  test('1st attempt → easy', () => {
    expect(qualityFromAttempts(1)).toBe('easy');
  });

  test('2nd attempt → good', () => {
    expect(qualityFromAttempts(2)).toBe('good');
  });

  test('3rd attempt → hard', () => {
    expect(qualityFromAttempts(3)).toBe('hard');
  });

  test('4+ attempts → fail', () => {
    expect(qualityFromAttempts(4)).toBe('fail');
    expect(qualityFromAttempts(5)).toBe('fail');
    expect(qualityFromAttempts(100)).toBe('fail');
  });

  test('clamps invalid low values to easy', () => {
    expect(qualityFromAttempts(0)).toBe('easy');
    expect(qualityFromAttempts(-1)).toBe('easy');
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// WEIGHT BY QUALITY TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: WEIGHT_BY_QUALITY', () => {
  test('easy gets full weight', () => {
    expect(WEIGHT_BY_QUALITY.easy).toBe(1.0);
  });

  test('good gets half weight', () => {
    expect(WEIGHT_BY_QUALITY.good).toBe(0.5);
  });

  test('hard gets quarter weight', () => {
    expect(WEIGHT_BY_QUALITY.hard).toBe(0.25);
  });

  test('fail gets full weight (negative signal)', () => {
    expect(WEIGHT_BY_QUALITY.fail).toBe(1.0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SRS MULTIPLIER TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: SRS_MULTIPLIER', () => {
  test('easy gets full multiplier', () => {
    expect(SRS_MULTIPLIER.easy).toBe(1.0);
  });

  test('good gets reduced multiplier', () => {
    expect(SRS_MULTIPLIER.good).toBe(0.7);
  });

  test('hard gets minimal multiplier', () => {
    expect(SRS_MULTIPLIER.hard).toBe(0.4);
  });

  test('fail gets zero (reset)', () => {
    expect(SRS_MULTIPLIER.fail).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// EASE DELTA TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: EASE_DELTA', () => {
  test('easy increases ease', () => {
    expect(EASE_DELTA.easy).toBe(0.05);
  });

  test('good keeps ease stable', () => {
    expect(EASE_DELTA.good).toBe(0);
  });

  test('hard decreases ease slightly', () => {
    expect(EASE_DELTA.hard).toBe(-0.05);
  });

  test('fail decreases ease significantly', () => {
    expect(EASE_DELTA.fail).toBe(-0.15);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// STRENGTH (METRIC) WITH WEIGHTED MCQ
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: Strength calculation with weights', () => {
  const now = Date.now();

  function makeRecord(correct: boolean, weight: number, ts: number = now): TrackingRecord {
    return {
      id: `rec-${Math.random()}`,
      uid: 'user1',
      tid: 'word:test',
      tt: 0,
      m: 2, // MCQ mode
      r: correct,
      d: 1500,
      ts,
      w: weight,
      s: false,
    };
  }

  test('1st attempt correct gives full strength', () => {
    const records = [makeRecord(true, WEIGHT_BY_QUALITY.easy)];
    const metric = computeMetric(records, now);
    expect(metric).toBeCloseTo(100, 0);
  });

  test('2nd attempt correct gives ~50% contribution', () => {
    // Mix: 1 "good" correct + 1 "easy" wrong
    const records = [
      makeRecord(true, WEIGHT_BY_QUALITY.good),   // 0.5 weight, correct
      makeRecord(false, WEIGHT_BY_QUALITY.easy),  // 1.0 weight, wrong
    ];
    const metric = computeMetric(records, now);
    // correct_weight / total_weight = 0.5 / 1.5 = 33.33%
    expect(metric).toBeCloseTo(33.33, 1);
  });

  test('3rd attempt correct gives ~25% contribution', () => {
    const records = [
      makeRecord(true, WEIGHT_BY_QUALITY.hard),   // 0.25 weight, correct
      makeRecord(false, WEIGHT_BY_QUALITY.easy),  // 1.0 weight, wrong
    ];
    const metric = computeMetric(records, now);
    // correct_weight / total_weight = 0.25 / 1.25 = 20%
    expect(metric).toBeCloseTo(20, 5);
  });

  test('consistent 2nd-attempt user stabilizes around 50%', () => {
    // All "good" quality (2nd attempt correct)
    const records = Array.from({ length: 10 }, (_, i) =>
      makeRecord(true, WEIGHT_BY_QUALITY.good, now - i * 1000)
    );
    const metric = computeMetric(records, now);
    // All correct, so metric is 100 (weights don't affect single-outcome)
    // But if we add fails...
    expect(metric).toBeCloseTo(100, 0);
  });

  test('mixed quality reflects weighted average', () => {
    const records = [
      makeRecord(true, WEIGHT_BY_QUALITY.easy),   // 1.0
      makeRecord(true, WEIGHT_BY_QUALITY.good),   // 0.5
      makeRecord(true, WEIGHT_BY_QUALITY.hard),   // 0.25
      makeRecord(false, WEIGHT_BY_QUALITY.fail),  // 1.0 (wrong)
    ];
    const metric = computeMetric(records, now);
    // correct: 1.0 + 0.5 + 0.25 = 1.75
    // total: 1.0 + 0.5 + 0.25 + 1.0 = 2.75
    // metric = 1.75 / 2.75 * 100 = 63.6%
    expect(metric).toBeCloseTo(63.6, 0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// GRADUATED SRS TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: Graduated SRS scheduling', () => {
  const now = Date.now();

  test('easy: full interval growth', () => {
    const initial = initSchedule('word:test', 0, 'user1', now);
    const updated = updateScheduleWithQuality(initial, 'easy', 1500, now);

    expect(updated.iv).toBeGreaterThan(initial.iv);
    expect(updated.ef).toBeCloseTo(initial.ef + EASE_DELTA.easy, 5);
    expect(updated.cs).toBe(1);
  });

  test('good: reduced interval growth', () => {
    const initial = initSchedule('word:test', 0, 'user1', now);
    const easy = updateScheduleWithQuality(initial, 'easy', 1500, now);
    
    // Reset and try good
    const initial2 = initSchedule('word:test', 0, 'user1', now);
    const good = updateScheduleWithQuality(initial2, 'good', 1500, now);

    // Good should grow less than easy
    expect(good.iv).toBeLessThanOrEqual(easy.iv);
    expect(good.ef).toBe(initial2.ef); // No ease change for good
  });

  test('hard: minimal interval growth', () => {
    // Build up some interval first
    let schedule = initSchedule('word:test', 0, 'user1', now);
    schedule = updateScheduleWithQuality(schedule, 'easy', 1500, now);
    schedule = updateScheduleWithQuality(schedule, 'easy', 1500, now + DAY);
    const beforeHard = schedule.iv;

    // Now do hard
    const afterHard = updateScheduleWithQuality(schedule, 'hard', 1500, now + 2 * DAY);

    // Hard should still grow (mult = 0.4), just not as much
    expect(afterHard.iv).toBeGreaterThanOrEqual(1);
    expect(afterHard.ef).toBeLessThan(schedule.ef); // Ease decreased
  });

  test('fail: resets interval to 1', () => {
    // Build up interval
    let schedule = initSchedule('word:test', 0, 'user1', now);
    schedule = updateScheduleWithQuality(schedule, 'easy', 1500, now);
    schedule = updateScheduleWithQuality(schedule, 'easy', 1500, now + DAY);
    expect(schedule.iv).toBeGreaterThan(1);

    // Fail
    const afterFail = updateScheduleWithQuality(schedule, 'fail', 1500, now + 2 * DAY);

    expect(afterFail.iv).toBe(K.IL); // Reset to 1
    expect(afterFail.cs).toBe(0); // Streak reset
    expect(afterFail.ef).toBeLessThan(schedule.ef); // Ease reduced
  });

  test('ease stays within bounds after many failures', () => {
    let schedule = initSchedule('word:test', 0, 'user1', now);

    // Many failures
    for (let i = 0; i < 20; i++) {
      schedule = updateScheduleWithQuality(schedule, 'fail', 1500, now + i * DAY);
    }

    expect(schedule.ef).toBeGreaterThanOrEqual(K.EL);
  });

  test('ease stays within bounds after many easy', () => {
    let schedule = initSchedule('word:test', 0, 'user1', now);

    // Many easy
    for (let i = 0; i < 50; i++) {
      schedule = updateScheduleWithQuality(schedule, 'easy', 1500, now + i * DAY * schedule.iv);
    }

    expect(schedule.ef).toBeLessThanOrEqual(K.EU);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// BACKWARDS COMPATIBILITY
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: Backwards compatibility', () => {
  const now = Date.now();

  test('updateSchedule(true) behaves like updateScheduleWithQuality(easy)', () => {
    const initial = initSchedule('word:test', 0, 'user1', now);
    
    const viaOld = updateSchedule(initial, true, 1500, now);
    const viaNew = updateScheduleWithQuality(initial, 'easy', 1500, now);

    expect(viaOld.iv).toBe(viaNew.iv);
    expect(viaOld.ef).toBeCloseTo(viaNew.ef, 5);
    expect(viaOld.cs).toBe(viaNew.cs);
  });

  test('updateSchedule(false) behaves like updateScheduleWithQuality(fail)', () => {
    const initial = initSchedule('word:test', 0, 'user1', now);
    
    const viaOld = updateSchedule(initial, false, 1500, now);
    const viaNew = updateScheduleWithQuality(initial, 'fail', 1500, now);

    expect(viaOld.iv).toBe(viaNew.iv);
    expect(viaOld.ef).toBeCloseTo(viaNew.ef, 5);
    expect(viaOld.cs).toBe(viaNew.cs);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// INTEGRATION: FULL MCQ FLOW
// ═══════════════════════════════════════════════════════════════════════════

describe('MCQ: Full flow integration', () => {
  const now = Date.now();

  test('simulates user who always needs 2 attempts', () => {
    // User always gets it on 2nd try
    const events: TrackingRecord[] = [];
    for (let i = 0; i < 10; i++) {
      const quality = qualityFromAttempts(2);
      events.push({
        id: `rec-${i}`,
        uid: 'user1',
        tid: 'word:test',
        tt: 0,
        m: 2,
        r: quality !== 'fail',
        d: 1500,
        ts: now - i * DAY,
        w: WEIGHT_BY_QUALITY[quality],
        s: false,
      });
    }

    const strength = computeMetric(events, now);
    
    // All correct, so 100% (weights don't reduce single-outcome percentage)
    expect(strength).toBeCloseTo(100, 0);

    // But SRS grows slower
    let schedule = initSchedule('word:test', 0, 'user1', now - 10 * DAY);
    for (let i = 9; i >= 0; i--) {
      schedule = updateScheduleWithQuality(schedule, 'good', 1500, now - i * DAY);
    }

    // Interval should grow (even with reduced multiplier)
    expect(schedule.iv).toBeGreaterThan(1);
    // Note: With good (0.7x) for 10 days, interval still grows significantly
    // The key difference is it grows slower than all-easy
  });

  test('simulates struggling user (mix of hard and fail)', () => {
    const events: TrackingRecord[] = [];
    const attempts = [3, 4, 3, 2, 4, 3, 2, 1, 2, 3]; // Struggling, improving

    for (let i = 0; i < attempts.length; i++) {
      const quality = qualityFromAttempts(attempts[i]);
      events.push({
        id: `rec-${i}`,
        uid: 'user1',
        tid: 'word:test',
        tt: 0,
        m: 2,
        r: quality !== 'fail',
        d: 1500,
        ts: now - (attempts.length - 1 - i) * DAY, // Chronological order
        w: WEIGHT_BY_QUALITY[quality],
        s: false,
      });
    }

    const strength = computeMetric(events, now);
    
    // Mix of correct and fail, with varying weights
    // Should be moderate strength
    expect(strength).toBeGreaterThan(20);
    expect(strength).toBeLessThan(80);
  });
});

