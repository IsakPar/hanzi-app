/**
 * Progress Metrics Engine - Development Assertions
 * Runtime checks that scream if something smells off (dev only)
 */

import { QueueItem, TargetMeta, UserPosition } from './types';

const isDev = __DEV__ ?? process.env.NODE_ENV === 'development';

/**
 * Validate queue integrity after building
 */
export function assertQueueValid(
  queue: QueueItem[],
  metas: Map<string, TargetMeta>,
  user: UserPosition,
  maxItems: number
): void {
  if (!isDev) return;

  // Check max items
  if (queue.length > maxItems) {
    console.error('[METRICS] Queue exceeds max items', {
      length: queue.length,
      max: maxItems,
    });
  }

  // Check for duplicates
  const seen = new Set<string>();
  for (const item of queue) {
    if (seen.has(item.tid)) {
      console.error('[METRICS] Duplicate atom in queue', item.tid);
    }
    seen.add(item.tid);
  }

  // Check gating rules
  for (const item of queue) {
    const meta = metas.get(item.tid);
    if (!meta) {
      console.warn('[METRICS] Atom in queue has no metadata', item.tid);
      continue;
    }

    // Future content check
    if (meta.pi > user.cp) {
      console.error('[METRICS] Future atom in queue', {
        atom: item.tid,
        atomLesson: meta.pi,
        userLesson: user.cp,
      });
    }

    // I+2 check
    if (meta.lv > user.cl + 1) {
      console.error('[METRICS] Beyond I+1 atom in queue', {
        atom: item.tid,
        atomLevel: meta.lv,
        userLevel: user.cl,
      });
    }
  }
}

/**
 * Validate SRS state sanity
 */
export function assertScheduleValid(
  tid: string,
  interval: number,
  easeFactor: number,
  streak: number
): void {
  if (!isDev) return;

  if (interval < 1 || interval > 365) {
    console.warn('[METRICS] Unusual interval', { tid, interval });
  }

  if (easeFactor < 1.3 || easeFactor > 2.5) {
    console.warn('[METRICS] Ease factor out of bounds', { tid, easeFactor });
  }

  if (streak < 0) {
    console.error('[METRICS] Negative streak', { tid, streak });
  }
}

/**
 * Validate metric score
 */
export function assertMetricValid(tid: string, metric: number): void {
  if (!isDev) return;

  if (metric < 0 || metric > 100) {
    console.error('[METRICS] Metric out of bounds', { tid, metric });
  }

  if (Number.isNaN(metric)) {
    console.error('[METRICS] NaN metric', { tid });
  }
}

/**
 * Validate priority score
 */
export function assertPriorityValid(
  tid: string,
  priority: number | null,
  meta: TargetMeta,
  user: UserPosition
): void {
  if (!isDev) return;

  // If priority is null, gating should be correct
  if (priority === null) {
    const shouldBeGated = meta.pi > user.cp || meta.lv > user.cl + 1;
    if (!shouldBeGated) {
      console.warn('[METRICS] Atom gated unexpectedly', { tid, meta, user });
    }
    return;
  }

  // If priority exists, it should be positive
  if (priority < 0) {
    console.error('[METRICS] Negative priority', { tid, priority });
  }

  if (Number.isNaN(priority)) {
    console.error('[METRICS] NaN priority', { tid });
  }
}

