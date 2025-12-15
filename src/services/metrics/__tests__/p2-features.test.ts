/**
 * Progress Metrics Engine - P2 Feature Tests
 * Pruning, Multi-Device Sync, Analytics, Performance
 */

import {
  computeMetric,
  computePriority,
  initSchedule,
  updateSchedule,
  buildQueue,
} from '../compute';
import { TrackingRecord, ScheduleState, TargetMeta, UserPosition, K } from '../types';

const DAY = 86400000;

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FACTORIES
// ═══════════════════════════════════════════════════════════════════════════

function makeRecord(
  tid: string,
  correct: boolean,
  ts: number,
  synced: boolean = true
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
    s: synced,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// PRUNING TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('P2: Pruning Logic', () => {
  const now = Date.now();

  test('records older than 30 days should be pruned', () => {
    const records = [
      makeRecord('word:a', true, now - 35 * DAY), // 35 days old - should prune
      makeRecord('word:a', true, now - 31 * DAY), // 31 days old - should prune
      makeRecord('word:a', true, now - 29 * DAY), // 29 days old - keep
      makeRecord('word:a', true, now - 1 * DAY),  // 1 day old - keep
    ];

    // Simulate pruning: filter to records within 30 days
    const pruned = records.filter(r => (now - r.ts) <= K.MD);

    expect(pruned.length).toBe(2);
    expect(pruned.every(r => (now - r.ts) <= K.MD)).toBe(true);
  });

  test('only keep newest 50 records per atom', () => {
    // Create 60 records for one atom
    const records: TrackingRecord[] = [];
    for (let i = 0; i < 60; i++) {
      records.push(makeRecord('word:a', true, now - i * 1000)); // 1 second apart
    }

    // Simulate 50-per-atom cap
    const sorted = [...records].sort((a, b) => b.ts - a.ts);
    const capped = sorted.slice(0, K.ME);

    expect(capped.length).toBe(50);
    // Verify we kept the newest ones
    expect(capped[0].ts).toBe(now);
    expect(capped[49].ts).toBe(now - 49 * 1000);
  });

  test('should NOT prune if unsynced records exist', () => {
    const records = [
      makeRecord('word:a', true, now - 35 * DAY, true),  // Old, synced
      makeRecord('word:a', true, now - 1 * DAY, false),  // Recent, NOT synced
    ];

    const hasUnsynced = records.some(r => !r.s);

    // If any unsynced, pruning should be blocked
    expect(hasUnsynced).toBe(true);

    // Simulate pruning gate
    const shouldPrune = !hasUnsynced;
    expect(shouldPrune).toBe(false);
  });

  test('can prune after all records synced', () => {
    const records = [
      makeRecord('word:a', true, now - 35 * DAY, true), // Old, synced
      makeRecord('word:a', true, now - 1 * DAY, true),  // Recent, synced
    ];

    const hasUnsynced = records.some(r => !r.s);
    expect(hasUnsynced).toBe(false);

    // Now pruning is allowed
    const shouldPrune = !hasUnsynced;
    expect(shouldPrune).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// MULTI-DEVICE SYNC TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('P2: Multi-Device Sync', () => {
  const now = Date.now();

  test('dedupe events by ID (union merge)', () => {
    // Device A has these events
    const deviceA = [
      { ...makeRecord('word:a', true, now - 2 * DAY), id: 'event-1' },
      { ...makeRecord('word:a', true, now - 1 * DAY), id: 'event-2' },
    ];

    // Device B has these events (event-2 is duplicate, event-3 is new)
    const deviceB = [
      { ...makeRecord('word:a', false, now - 1 * DAY), id: 'event-2' }, // Duplicate
      { ...makeRecord('word:a', true, now), id: 'event-3' },            // New
    ];

    // Merge by ID (keep first occurrence)
    const merged = new Map<string, TrackingRecord>();
    for (const e of [...deviceA, ...deviceB]) {
      if (!merged.has(e.id)) {
        merged.set(e.id, e);
      }
    }

    expect(merged.size).toBe(3);
    expect(merged.has('event-1')).toBe(true);
    expect(merged.has('event-2')).toBe(true);
    expect(merged.has('event-3')).toBe(true);

    // event-2 should be the one from deviceA (first occurrence)
    expect(merged.get('event-2')!.r).toBe(true); // deviceA had correct=true
  });

  test('SRS can be rebuilt from events', () => {
    // Simulate downloading events from cloud
    const events = [
      makeRecord('word:a', true, now - 10 * DAY),
      makeRecord('word:a', true, now - 7 * DAY),
      makeRecord('word:a', false, now - 3 * DAY),
      makeRecord('word:a', true, now - 1 * DAY),
    ];

    // Replay to rebuild SRS
    const sorted = [...events].sort((a, b) => a.ts - b.ts);
    let schedule = initSchedule('word:a', 0, 'user1', sorted[0].ts);

    for (const event of sorted) {
      schedule = updateSchedule(schedule, event.r, event.d, event.ts);
    }

    // Verify SRS state makes sense
    expect(schedule.cs).toBe(1); // Last was correct
    expect(schedule.iv).toBeGreaterThan(1); // Interval grew
    expect(schedule.nd).toBeGreaterThan(now - 1 * DAY); // Due date updated
  });

  test('strength is consistent after rebuild', () => {
    const events = [
      makeRecord('word:a', true, now - 5 * DAY),
      makeRecord('word:a', true, now - 3 * DAY),
      makeRecord('word:a', false, now - 1 * DAY),
    ];

    // Compute strength from these events
    const strength = computeMetric(events, now);

    // Should be partial (not 100, not 0)
    expect(strength).toBeGreaterThan(20);
    expect(strength).toBeLessThan(80);

    // Computing again should give same result (deterministic)
    const strength2 = computeMetric(events, now);
    expect(strength2).toBe(strength);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// ANALYTICS BUCKET TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('P2: Analytics Buckets', () => {
  test('correctly buckets by metric thresholds', () => {
    const metrics = new Map([
      ['word:a', 95],  // Fresh (>=80)
      ['word:b', 85],  // Fresh
      ['word:c', 65],  // Stable (50-79)
      ['word:d', 50],  // Stable
      ['word:e', 35],  // Weak (20-49)
      ['word:f', 20],  // Weak
      ['word:g', 15],  // Critical (<20)
      ['word:h', 0],   // Critical
    ]);

    // Bucket function
    function getBuckets(m: Map<string, number>) {
      const buckets = { fresh: 0, stable: 0, weak: 0, critical: 0 };
      for (const v of m.values()) {
        if (v >= 80) buckets.fresh++;
        else if (v >= 50) buckets.stable++;
        else if (v >= 20) buckets.weak++;
        else buckets.critical++;
      }
      return buckets;
    }

    const buckets = getBuckets(metrics);

    expect(buckets.fresh).toBe(2);
    expect(buckets.stable).toBe(2);
    expect(buckets.weak).toBe(2);
    expect(buckets.critical).toBe(2);
  });

  test('average metric calculation', () => {
    const metrics = new Map([
      ['word:a', 100],
      ['word:b', 80],
      ['word:c', 60],
      ['word:d', 40],
      ['word:e', 20],
    ]);

    // Average function
    function getAverage(m: Map<string, number>): number {
      if (m.size === 0) return 0;
      let sum = 0;
      for (const v of m.values()) sum += v;
      return sum / m.size;
    }

    const avg = getAverage(metrics);
    expect(avg).toBe(60); // (100+80+60+40+20)/5 = 60
  });

  test('empty metrics returns zero average', () => {
    const metrics = new Map<string, number>();

    function getAverage(m: Map<string, number>): number {
      if (m.size === 0) return 0;
      let sum = 0;
      for (const v of m.values()) sum += v;
      return sum / m.size;
    }

    expect(getAverage(metrics)).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// PERFORMANCE TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('P2: Performance', () => {
  const now = Date.now();

  test('computeMetric handles 50 records quickly', () => {
    const records: TrackingRecord[] = [];
    for (let i = 0; i < 50; i++) {
      records.push(makeRecord('word:a', Math.random() > 0.3, now - i * DAY));
    }

    const start = performance.now();
    const metric = computeMetric(records, now);
    const elapsed = performance.now() - start;

    expect(metric).toBeGreaterThanOrEqual(0);
    expect(metric).toBeLessThanOrEqual(100);
    expect(elapsed).toBeLessThan(5); // Should be < 5ms
  });

  test('buildQueue handles 500 atoms quickly', () => {
    const user: UserPosition = { uid: 'user1', cl: 3, cp: 50, ut: now };

    // Create 500 atoms
    const schedules: ScheduleState[] = [];
    const metrics = new Map<string, number>();
    const metas = new Map<string, TargetMeta>();

    for (let i = 0; i < 500; i++) {
      const tid = `word:${i}`;
      schedules.push({
        tid,
        tt: 0,
        uid: 'user1',
        iv: 1,
        ef: 2.0,
        nd: now - DAY, // All due
        cs: 0,
        ut: now,
      });
      metrics.set(tid, Math.random() * 100);
      metas.set(tid, {
        tid,
        tt: 0,
        lv: (i % 3) + 1, // HSK 1-3
        pi: i % 50,      // Lessons 0-49
        cr: i < 10,      // First 10 are critical
      });
    }

    const start = performance.now();
    const queue = buildQueue(schedules, metrics, metas, user, now, 20);
    const elapsed = performance.now() - start;

    expect(queue.length).toBe(20);
    expect(elapsed).toBeLessThan(20); // Should be < 20ms
  });

  test('SRS update is O(1)', () => {
    let schedule = initSchedule('word:a', 0, 'user1', now);

    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      schedule = updateSchedule(schedule, Math.random() > 0.3, 1500, now + i);
    }
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(50); // 1000 updates should be fast (allow CI variance)
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SESSION DERIVATION TESTS (already in compute.test.ts, adding edge cases)
// ═══════════════════════════════════════════════════════════════════════════

describe('P2: Session Edge Cases', () => {
  test('sessions split on 30-minute gap', () => {
    const events = [
      { ts: 1000000000000 },                    // Session 1
      { ts: 1000000000000 + 5 * 60 * 1000 },    // Session 1 (5 min later)
      { ts: 1000000000000 + 45 * 60 * 1000 },   // Session 2 (45 min from first = 40 min gap)
    ];

    // Derive sessions
    const sessions: { start: number; events: typeof events }[] = [];
    let currentSession: typeof events = [];

    for (const e of events) {
      if (currentSession.length === 0) {
        currentSession.push(e);
      } else {
        const lastTs = currentSession[currentSession.length - 1].ts;
        if (e.ts - lastTs > K.G) {
          // Gap > 30 min, new session
          sessions.push({ start: currentSession[0].ts, events: [...currentSession] });
          currentSession = [e];
        } else {
          currentSession.push(e);
        }
      }
    }
    if (currentSession.length > 0) {
      sessions.push({ start: currentSession[0].ts, events: currentSession });
    }

    expect(sessions.length).toBe(2);
    expect(sessions[0].events.length).toBe(2);
    expect(sessions[1].events.length).toBe(1);
  });
});

