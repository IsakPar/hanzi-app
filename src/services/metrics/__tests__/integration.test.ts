/**
 * Progress Metrics Engine - Integration Tests
 * Golden path tests that run the full flow end-to-end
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
const HOUR = 3600000;

// ═══════════════════════════════════════════════════════════════════════════
// SCENARIO A: Complete Learning Journey
// ═══════════════════════════════════════════════════════════════════════════

describe('Golden Path: Complete Learning Journey', () => {
  // Setup: 3 atoms with different characteristics
  const atoms = {
    nihao: {
      id: 'word:nihao',
      meta: { tid: 'word:nihao', tt: 0 as const, lv: 1, pi: 0, cr: true },  // HSK1, lesson 0, critical
    },
    chifan: {
      id: 'word:chifan',
      meta: { tid: 'word:chifan', tt: 0 as const, lv: 1, pi: 5, cr: false }, // HSK1, lesson 5
    },
    suiran: {
      id: 'word:suiran',
      meta: { tid: 'word:suiran', tt: 0 as const, lv: 3, pi: 8, cr: false }, // HSK3, lesson 8 (I+1)
    },
  };

  // User at HSK2, lesson 10
  const user: UserPosition = { uid: 'user1', cl: 2, cp: 10, ut: 0 };

  // Timeline: 10 days of practice
  const baseTime = Date.now();
  const timeline = {
    day0: baseTime - 10 * DAY,
    day3: baseTime - 7 * DAY,
    day5: baseTime - 5 * DAY,
    day7: baseTime - 3 * DAY,
    day9: baseTime - 1 * DAY,
    now: baseTime,
  };

  function makeRecord(
    atomId: string,
    correct: boolean,
    ts: number,
    durationMs: number = 1500
  ): TrackingRecord {
    return {
      id: `rec-${atomId}-${ts}`,
      uid: 'user1',
      tid: atomId,
      tt: 0,
      m: 1,
      r: correct,
      d: durationMs,
      ts,
      w: 1.0,
      s: false,
    };
  }

  test('simulates 10-day learning journey with expected queue order', () => {
    // ═══════════════════════════════════════════════════════════════════════
    // STEP 1: Build event history
    // ═══════════════════════════════════════════════════════════════════════
    
    const events: Record<string, TrackingRecord[]> = {
      [atoms.nihao.id]: [
        // 你好: Mastered early, occasional review
        makeRecord(atoms.nihao.id, true, timeline.day0),
        makeRecord(atoms.nihao.id, true, timeline.day3),
        makeRecord(atoms.nihao.id, true, timeline.day7),
      ],
      [atoms.chifan.id]: [
        // 吃饭: Struggling, mixed results
        makeRecord(atoms.chifan.id, true, timeline.day0),
        makeRecord(atoms.chifan.id, false, timeline.day3),
        makeRecord(atoms.chifan.id, false, timeline.day5),
        makeRecord(atoms.chifan.id, true, timeline.day7),
        makeRecord(atoms.chifan.id, false, timeline.day9), // Recent failure
      ],
      [atoms.suiran.id]: [
        // 虽然: New I+1 word, just introduced
        makeRecord(atoms.suiran.id, true, timeline.day7),
        makeRecord(atoms.suiran.id, false, timeline.day9), // Recent failure
      ],
    };

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 2: Compute strengths
    // ═══════════════════════════════════════════════════════════════════════
    
    const strengths = new Map<string, number>();
    for (const [atomId, records] of Object.entries(events)) {
      strengths.set(atomId, computeMetric(records, timeline.now));
    }

    // Verify strength expectations
    const nihaoStrength = strengths.get(atoms.nihao.id)!;
    const chifanStrength = strengths.get(atoms.chifan.id)!;
    const suiranStrength = strengths.get(atoms.suiran.id)!;

    // 你好: All correct, should be high
    expect(nihaoStrength).toBeGreaterThan(80);
    
    // 吃饭: 2/5 correct recently, should be low-mid
    expect(chifanStrength).toBeGreaterThan(20);
    expect(chifanStrength).toBeLessThan(60);
    
    // 虽然: 1/2 correct, recent failure, should be mid
    expect(suiranStrength).toBeGreaterThan(30);
    expect(suiranStrength).toBeLessThan(70);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 3: Build SRS state by replaying events
    // ═══════════════════════════════════════════════════════════════════════
    
    const schedules: ScheduleState[] = [];
    
    for (const [atomId, records] of Object.entries(events)) {
      const sorted = [...records].sort((a, b) => a.ts - b.ts);
      let schedule = initSchedule(atomId, 0, 'user1', sorted[0].ts);
      
      for (const rec of sorted) {
        schedule = updateSchedule(schedule, rec.r, rec.d, rec.ts);
      }
      
      schedules.push(schedule);
    }

    // Verify SRS expectations
    const nihaoSRS = schedules.find(s => s.tid === atoms.nihao.id)!;
    const chifanSRS = schedules.find(s => s.tid === atoms.chifan.id)!;
    const suiranSRS = schedules.find(s => s.tid === atoms.suiran.id)!;

    // 你好: 3 correct in a row, interval should be growing
    expect(nihaoSRS.cs).toBe(3); // 3 consecutive correct
    expect(nihaoSRS.iv).toBeGreaterThan(3); // Interval > 3 days
    
    // 吃饭: Ended with failure, interval reset to 1
    expect(chifanSRS.cs).toBe(0); // Streak broken
    expect(chifanSRS.iv).toBe(1); // Reset to 1 day
    
    // 虽然: Ended with failure, interval reset to 1
    expect(suiranSRS.cs).toBe(0);
    expect(suiranSRS.iv).toBe(1);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 4: Compute priorities
    // ═══════════════════════════════════════════════════════════════════════
    
    const metas = new Map<string, TargetMeta>([
      [atoms.nihao.id, atoms.nihao.meta],
      [atoms.chifan.id, atoms.chifan.meta],
      [atoms.suiran.id, atoms.suiran.meta],
    ]);

    const nihaoPriority = computePriority(nihaoStrength, atoms.nihao.meta, user);
    const chifanPriority = computePriority(chifanStrength, atoms.chifan.meta, user);
    const suiranPriority = computePriority(suiranStrength, atoms.suiran.meta, user);

    // All should have valid priorities (not gated)
    expect(nihaoPriority).not.toBeNull();
    expect(chifanPriority).not.toBeNull();
    expect(suiranPriority).not.toBeNull();

    // 你好: High strength, old lesson, HSK1 when user is HSK2 → low priority
    // But it's critical, so has a floor
    expect(nihaoPriority).toBeGreaterThanOrEqual(K.CF);
    
    // 吃饭: Low strength, old lesson, HSK1 → moderate priority
    expect(chifanPriority).toBeGreaterThan(nihaoPriority!);
    
    // 虽然: Low-mid strength, fresh lesson (2 ago), I+1 → highest priority
    // Gets level boost (1.15) and freshness boost (1.3)
    expect(suiranPriority).toBeGreaterThan(chifanPriority!);

    // ═══════════════════════════════════════════════════════════════════════
    // STEP 5: Build queue and verify order
    // ═══════════════════════════════════════════════════════════════════════
    
    // Make all items due now for this test
    const dueSchedules = schedules.map(s => ({ ...s, nd: timeline.now - DAY }));
    
    const queue = buildQueue(dueSchedules, strengths, metas, user, timeline.now, 10);

    // Verify queue order: suiran (I+1 + weak + fresh) > chifan (weak) > nihao (strong + old)
    expect(queue.length).toBe(3);
    expect(queue[0].tid).toBe(atoms.suiran.id);  // Highest priority
    expect(queue[1].tid).toBe(atoms.chifan.id);  // Second
    expect(queue[2].tid).toBe(atoms.nihao.id);   // Lowest (but still included due to critical)

    // Verify no duplicates
    const uniqueIds = new Set(queue.map(q => q.tid));
    expect(uniqueIds.size).toBe(queue.length);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SCENARIO B: I+1 Gating Behavior
// ═══════════════════════════════════════════════════════════════════════════

describe('Golden Path: I+1 Gating', () => {
  test('correctly gates future content and beyond-I+1 content', () => {
    const now = Date.now();
    
    // User at HSK2, lesson 10
    const user: UserPosition = { uid: 'user1', cl: 2, cp: 10, ut: now };
    
    // Atoms at various levels and positions
    const atoms: TargetMeta[] = [
      { tid: 'hsk1-old', tt: 0, lv: 1, pi: 0, cr: false },     // HSK1, old lesson → allowed
      { tid: 'hsk2-current', tt: 0, lv: 2, pi: 8, cr: false }, // HSK2, current → allowed
      { tid: 'hsk3-fresh', tt: 0, lv: 3, pi: 9, cr: false },   // HSK3 (I+1), fresh → allowed
      { tid: 'hsk4-stretch', tt: 0, lv: 4, pi: 5, cr: false }, // HSK4 (I+2) → GATED
      { tid: 'hsk2-future', tt: 0, lv: 2, pi: 15, cr: false }, // HSK2, future lesson → GATED
    ];
    
    const metas = new Map(atoms.map(a => [a.tid, a]));
    const strengths = new Map(atoms.map(a => [a.tid, 50])); // All medium strength
    
    // Create due schedules for all
    const schedules: ScheduleState[] = atoms.map(a => ({
      tid: a.tid,
      tt: a.tt,
      uid: 'user1',
      iv: 1,
      ef: 2.0,
      nd: now - DAY, // All due
      cs: 0,
      ut: now,
    }));
    
    const queue = buildQueue(schedules, strengths, metas, user, now, 20);
    
    // Should only include 3 atoms (gated 2)
    expect(queue.length).toBe(3);
    
    const queueIds = new Set(queue.map(q => q.tid));
    
    // Allowed
    expect(queueIds.has('hsk1-old')).toBe(true);
    expect(queueIds.has('hsk2-current')).toBe(true);
    expect(queueIds.has('hsk3-fresh')).toBe(true);
    
    // Gated
    expect(queueIds.has('hsk4-stretch')).toBe(false);  // Beyond I+1
    expect(queueIds.has('hsk2-future')).toBe(false);   // Future lesson
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// SCENARIO C: Rescue Behavior
// ═══════════════════════════════════════════════════════════════════════════

describe('Golden Path: Rescue Items', () => {
  test('rescues weak items that are almost due', () => {
    const now = Date.now();
    
    const user: UserPosition = { uid: 'user1', cl: 2, cp: 10, ut: now };
    
    const atoms: TargetMeta[] = [
      { tid: 'due-strong', tt: 0, lv: 2, pi: 5, cr: false },
      { tid: 'almost-due-weak', tt: 0, lv: 2, pi: 6, cr: false },
      { tid: 'almost-due-strong', tt: 0, lv: 2, pi: 7, cr: false },
      { tid: 'not-due-weak', tt: 0, lv: 2, pi: 8, cr: false },
    ];
    
    const metas = new Map(atoms.map(a => [a.tid, a]));
    
    // Varying strengths
    const strengths = new Map([
      ['due-strong', 80],
      ['almost-due-weak', 30],      // Weak enough to rescue
      ['almost-due-strong', 80],    // Too strong to rescue
      ['not-due-weak', 30],         // Weak but not almost due
    ]);
    
    const schedules: ScheduleState[] = [
      { tid: 'due-strong', tt: 0, uid: 'user1', iv: 1, ef: 2.0, nd: now - DAY, cs: 0, ut: now },
      { tid: 'almost-due-weak', tt: 0, uid: 'user1', iv: 1, ef: 2.0, nd: now + 2 * DAY, cs: 0, ut: now }, // Due in 2 days (rescuable)
      { tid: 'almost-due-strong', tt: 0, uid: 'user1', iv: 1, ef: 2.0, nd: now + 2 * DAY, cs: 0, ut: now }, // Due in 2 days but strong
      { tid: 'not-due-weak', tt: 0, uid: 'user1', iv: 1, ef: 2.0, nd: now + 10 * DAY, cs: 0, ut: now }, // Due in 10 days (not rescuable)
    ];
    
    const queue = buildQueue(schedules, strengths, metas, user, now, 20);
    
    const queueIds = queue.map(q => q.tid);
    
    // Due items included
    expect(queueIds).toContain('due-strong');
    
    // Rescued: almost due + weak
    expect(queueIds).toContain('almost-due-weak');
    
    // Not rescued: almost due but strong
    expect(queueIds).not.toContain('almost-due-strong');
    
    // Not rescued: weak but not almost due
    expect(queueIds).not.toContain('not-due-weak');
  });
});

