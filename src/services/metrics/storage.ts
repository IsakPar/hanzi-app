/**
 * Progress Metrics Engine - Storage Layer
 * SQLite persistence for tracking data
 */

import * as SQLite from 'expo-sqlite';
import { 
  TrackingRecord, 
  ScheduleState, 
  TargetMeta, 
  UserPosition,
  K 
} from './types';

// ═══════════════════════════════════════════════════════════════════════════
// DATABASE INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════

let db: SQLite.SQLiteDatabase | null = null;

export async function initStorage(): Promise<void> {
  if (db) return;
  
  db = await SQLite.openDatabaseAsync('metrics.db');
  
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS tr (
      id TEXT PRIMARY KEY,
      uid TEXT NOT NULL,
      tid TEXT NOT NULL,
      tt INTEGER NOT NULL,
      m INTEGER NOT NULL,
      r INTEGER NOT NULL,
      d INTEGER NOT NULL,
      ts INTEGER NOT NULL,
      w REAL DEFAULT 1.0,
      s INTEGER DEFAULT 0
    );
    
    CREATE TABLE IF NOT EXISTS ss (
      uid TEXT NOT NULL,
      tid TEXT NOT NULL,
      tt INTEGER NOT NULL,
      iv REAL NOT NULL,
      ef REAL NOT NULL,
      nd INTEGER NOT NULL,
      cs INTEGER NOT NULL,
      ut INTEGER NOT NULL,
      PRIMARY KEY (uid, tid)
    );
    
    CREATE TABLE IF NOT EXISTS tm (
      tid TEXT PRIMARY KEY,
      tt INTEGER NOT NULL,
      lv INTEGER NOT NULL,
      pi INTEGER,
      cr INTEGER DEFAULT 0,
      sa INTEGER NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS up (
      uid TEXT PRIMARY KEY,
      cl INTEGER NOT NULL DEFAULT 1,
      cp INTEGER NOT NULL DEFAULT 0,
      ut INTEGER NOT NULL
    );
    
    CREATE INDEX IF NOT EXISTS idx_tr_ut ON tr(uid, tid);
    CREATE INDEX IF NOT EXISTS idx_tr_ts ON tr(ts);
    CREATE INDEX IF NOT EXISTS idx_tr_s ON tr(s);
    CREATE INDEX IF NOT EXISTS idx_ss_nd ON ss(uid, nd);
    CREATE INDEX IF NOT EXISTS idx_tm_lv ON tm(lv);
  `);
}

function getDb(): SQLite.SQLiteDatabase {
  if (!db) throw new Error('Storage not initialized');
  return db;
}

// ═══════════════════════════════════════════════════════════════════════════
// TRACKING RECORDS
// ═══════════════════════════════════════════════════════════════════════════

export async function insertRecord(rec: TrackingRecord): Promise<void> {
  const d = getDb();
  await d.runAsync(
    `INSERT INTO tr (id, uid, tid, tt, m, r, d, ts, w, s) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [rec.id, rec.uid, rec.tid, rec.tt, rec.m, rec.r ? 1 : 0, rec.d, rec.ts, rec.w, rec.s ? 1 : 0]
  );
}

export async function getRecordsForTarget(uid: string, tid: string): Promise<TrackingRecord[]> {
  const d = getDb();
  const rows = await d.getAllAsync<any>(
    `SELECT * FROM tr WHERE uid = ? AND tid = ? ORDER BY ts DESC LIMIT ?`,
    [uid, tid, K.ME]
  );
  
  return rows.map(r => ({
    id: r.id,
    uid: r.uid,
    tid: r.tid,
    tt: r.tt as 0 | 1,
    m: r.m,
    r: r.r === 1,
    d: r.d,
    ts: r.ts,
    w: r.w,
    s: r.s === 1,
  }));
}

export async function getUnsyncedRecords(uid: string): Promise<TrackingRecord[]> {
  const d = getDb();
  const rows = await d.getAllAsync<any>(
    `SELECT * FROM tr WHERE uid = ? AND s = 0 ORDER BY ts`,
    [uid]
  );
  
  return rows.map(r => ({
    id: r.id,
    uid: r.uid,
    tid: r.tid,
    tt: r.tt as 0 | 1,
    m: r.m,
    r: r.r === 1,
    d: r.d,
    ts: r.ts,
    w: r.w,
    s: false,
  }));
}

export async function markRecordsSynced(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const d = getDb();
  const placeholders = ids.map(() => '?').join(',');
  await d.runAsync(
    `UPDATE tr SET s = 1 WHERE id IN (${placeholders})`,
    ids
  );
}

export async function getUnsyncedCount(uid: string): Promise<number> {
  const d = getDb();
  const result = await d.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM tr WHERE uid = ? AND s = 0`,
    [uid]
  );
  return result?.c ?? 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// SCHEDULE STATE
// ═══════════════════════════════════════════════════════════════════════════

export async function getSchedule(uid: string, tid: string): Promise<ScheduleState | null> {
  const d = getDb();
  const row = await d.getFirstAsync<any>(
    `SELECT * FROM ss WHERE uid = ? AND tid = ?`,
    [uid, tid]
  );
  
  if (!row) return null;
  
  return {
    tid: row.tid,
    tt: row.tt as 0 | 1,
    uid: row.uid,
    iv: row.iv,
    ef: row.ef,
    nd: row.nd,
    cs: row.cs,
    ut: row.ut,
  };
}

export async function saveSchedule(state: ScheduleState): Promise<void> {
  const d = getDb();
  await d.runAsync(
    `INSERT OR REPLACE INTO ss (uid, tid, tt, iv, ef, nd, cs, ut) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [state.uid, state.tid, state.tt, state.iv, state.ef, state.nd, state.cs, state.ut]
  );
}

export async function getAllSchedules(uid: string): Promise<ScheduleState[]> {
  const d = getDb();
  const rows = await d.getAllAsync<any>(
    `SELECT * FROM ss WHERE uid = ?`,
    [uid]
  );
  
  return rows.map(r => ({
    tid: r.tid,
    tt: r.tt as 0 | 1,
    uid: r.uid,
    iv: r.iv,
    ef: r.ef,
    nd: r.nd,
    cs: r.cs,
    ut: r.ut,
  }));
}

/**
 * Get SRS due items (where next due date <= now)
 * Returns items ordered by due date (oldest first)
 */
export async function getDueItems(
  now: number,
  limit: number = 20
): Promise<Array<{ atomId: string; atomType: 0 | 1; dueDate: number }>> {
  const d = getDb();
  const rows = await d.getAllAsync<{ tid: string; tt: number; nd: number }>(
    `SELECT tid, tt, nd FROM ss WHERE nd <= ? ORDER BY nd ASC LIMIT ?`,
    [now, limit]
  );
  
  return rows.map(r => ({
    atomId: r.tid,
    atomType: r.tt as 0 | 1,
    dueDate: r.nd,
  }));
}

/**
 * Get count of due items for display
 */
export async function getDueCount(now: number): Promise<number> {
  const d = getDb();
  const result = await d.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) as c FROM ss WHERE nd <= ?`,
    [now]
  );
  return result?.c ?? 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// TARGET METADATA
// ═══════════════════════════════════════════════════════════════════════════

export async function getMeta(tid: string): Promise<TargetMeta | null> {
  const d = getDb();
  const row = await d.getFirstAsync<any>(
    `SELECT * FROM tm WHERE tid = ?`,
    [tid]
  );
  
  if (!row) return null;
  
  return {
    tid: row.tid,
    tt: row.tt as 0 | 1,
    lv: row.lv,
    pi: row.pi,
    cr: row.cr === 1,
  };
}

export async function saveMeta(meta: TargetMeta, syncedAt: number): Promise<void> {
  const d = getDb();
  await d.runAsync(
    `INSERT OR REPLACE INTO tm (tid, tt, lv, pi, cr, sa) VALUES (?, ?, ?, ?, ?, ?)`,
    [meta.tid, meta.tt, meta.lv, meta.pi, meta.cr ? 1 : 0, syncedAt]
  );
}

export async function bulkSaveMeta(metas: TargetMeta[], syncedAt: number): Promise<void> {
  const d = getDb();
  
  await d.withTransactionAsync(async () => {
    for (const meta of metas) {
      await d.runAsync(
        `INSERT OR REPLACE INTO tm (tid, tt, lv, pi, cr, sa) VALUES (?, ?, ?, ?, ?, ?)`,
        [meta.tid, meta.tt, meta.lv, meta.pi, meta.cr ? 1 : 0, syncedAt]
      );
    }
  });
}

export async function getAllMetas(): Promise<Map<string, TargetMeta>> {
  const d = getDb();
  const rows = await d.getAllAsync<any>(`SELECT * FROM tm`);
  
  const map = new Map<string, TargetMeta>();
  for (const r of rows) {
    map.set(r.tid, {
      tid: r.tid,
      tt: r.tt as 0 | 1,
      lv: r.lv,
      pi: r.pi,
      cr: r.cr === 1,
    });
  }
  return map;
}

// ═══════════════════════════════════════════════════════════════════════════
// USER POSITION
// ═══════════════════════════════════════════════════════════════════════════

export async function getPosition(uid: string): Promise<UserPosition | null> {
  const d = getDb();
  const row = await d.getFirstAsync<any>(
    `SELECT * FROM up WHERE uid = ?`,
    [uid]
  );
  
  if (!row) return null;
  
  return {
    uid: row.uid,
    cl: row.cl,
    cp: row.cp,
    ut: row.ut,
  };
}

export async function savePosition(pos: UserPosition): Promise<void> {
  const d = getDb();
  await d.runAsync(
    `INSERT OR REPLACE INTO up (uid, cl, cp, ut) VALUES (?, ?, ?, ?)`,
    [pos.uid, pos.cl, pos.cp, pos.ut]
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// PRUNING
// ═══════════════════════════════════════════════════════════════════════════

export async function pruneRecords(uid: string, t: number): Promise<number> {
  const d = getDb();
  
  // Check for unsynced
  const unsyncedCount = await getUnsyncedCount(uid);
  if (unsyncedCount > 0) {
    return 0; // Skip if unsynced exist
  }
  
  const cutoff = t - K.MD;
  
  // Delete old records
  const r1 = await d.runAsync(
    `DELETE FROM tr WHERE uid = ? AND ts < ?`,
    [uid, cutoff]
  );
  
  // Delete excess per target (keep newest K.ME)
  const r2 = await d.runAsync(`
    DELETE FROM tr WHERE uid = ? AND id IN (
      SELECT e1.id FROM tr e1
      WHERE e1.uid = ?
        AND (
          SELECT COUNT(*) FROM tr e2 
          WHERE e2.uid = e1.uid 
            AND e2.tid = e1.tid 
            AND e2.ts > e1.ts
        ) >= ?
    )
  `, [uid, uid, K.ME]);
  
  return (r1.changes ?? 0) + (r2.changes ?? 0);
}

// ═══════════════════════════════════════════════════════════════════════════
// BULK OPERATIONS (for sync)
// ═══════════════════════════════════════════════════════════════════════════

export async function bulkInsertRecords(records: TrackingRecord[]): Promise<void> {
  if (!records.length) return;
  const d = getDb();
  
  await d.withTransactionAsync(async () => {
    for (const rec of records) {
      await d.runAsync(
        `INSERT OR IGNORE INTO tr (id, uid, tid, tt, m, r, d, ts, w, s) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [rec.id, rec.uid, rec.tid, rec.tt, rec.m, rec.r ? 1 : 0, rec.d, rec.ts, rec.w]
      );
    }
  });
}

export async function getAllRecordsForUser(uid: string): Promise<Map<string, TrackingRecord[]>> {
  const d = getDb();
  const rows = await d.getAllAsync<any>(
    `SELECT * FROM tr WHERE uid = ? ORDER BY tid, ts`,
    [uid]
  );
  
  const map = new Map<string, TrackingRecord[]>();
  
  for (const r of rows) {
    const rec: TrackingRecord = {
      id: r.id,
      uid: r.uid,
      tid: r.tid,
      tt: r.tt as 0 | 1,
      m: r.m,
      r: r.r === 1,
      d: r.d,
      ts: r.ts,
      w: r.w,
      s: r.s === 1,
    };
    
    const existing = map.get(r.tid) || [];
    existing.push(rec);
    map.set(r.tid, existing);
  }
  
  return map;
}

export async function getDistinctTargets(uid: string): Promise<Array<{ tid: string; tt: 0 | 1 }>> {
  const d = getDb();
  const rows = await d.getAllAsync<{ tid: string; tt: number }>(
    `SELECT DISTINCT tid, tt FROM tr WHERE uid = ?`,
    [uid]
  );
  
  return rows.map(r => ({ tid: r.tid, tt: r.tt as 0 | 1 }));
}

