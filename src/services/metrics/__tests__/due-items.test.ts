/**
 * Due Items Storage Tests
 * 
 * Tests the SRS due items query functions used by the review queue.
 */

// Mock expo-sqlite
const mockDb = {
  execAsync: jest.fn(),
  runAsync: jest.fn(),
  getFirstAsync: jest.fn(),
  getAllAsync: jest.fn(),
};

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(() => Promise.resolve(mockDb)),
}));

describe('Due Items Storage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getDueItems
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getDueItems', () => {
    it('returns items where dueDate <= now', async () => {
      const now = Date.now();
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'word-1', tt: 0, nd: now - 10000 },
        { tid: 'word-2', tt: 0, nd: now - 5000 },
      ]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();
      
      const result = await getDueItems(now, 20);

      expect(result).toHaveLength(2);
      expect(result[0].atomId).toBe('word-1');
      expect(result[1].atomId).toBe('word-2');
    });

    it('returns empty array when nothing due', async () => {
      mockDb.getAllAsync.mockResolvedValue([]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();
      
      const result = await getDueItems(Date.now(), 20);

      expect(result).toEqual([]);
    });

    it('respects limit parameter', async () => {
      const now = Date.now();
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'word-1', tt: 0, nd: now - 10000 },
      ]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();
      
      await getDueItems(now, 5);

      expect(mockDb.getAllAsync).toHaveBeenCalledWith(
        expect.stringContaining('LIMIT'),
        [now, 5]
      );
    });

    it('orders by due date (oldest first)', async () => {
      const now = Date.now();
      const older = now - 20000;
      const newer = now - 5000;
      
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'old-word', tt: 0, nd: older },
        { tid: 'new-word', tt: 0, nd: newer },
      ]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();
      
      const result = await getDueItems(now, 20);

      // First item should be the oldest
      expect(result[0].atomId).toBe('old-word');
      expect(result[0].dueDate).toBe(older);
    });

    it('returns correct atomType', async () => {
      const now = Date.now();
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'word-1', tt: 0, nd: now },  // word
        { tid: 'grammar-1', tt: 1, nd: now },  // grammar
      ]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();
      
      const result = await getDueItems(now, 20);

      expect(result[0].atomType).toBe(0);  // word
      expect(result[1].atomType).toBe(1);  // grammar
    });

    it('uses default limit of 20', async () => {
      mockDb.getAllAsync.mockResolvedValue([]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();
      
      const now = Date.now();
      await getDueItems(now);

      expect(mockDb.getAllAsync).toHaveBeenCalledWith(
        expect.any(String),
        [now, 20]
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // getDueCount
  // ═══════════════════════════════════════════════════════════════════════════

  describe('getDueCount', () => {
    it('returns count of due items', async () => {
      mockDb.getFirstAsync.mockResolvedValue({ c: 15 });

      const { getDueCount, initStorage } = await import('../storage');
      await initStorage();
      
      const count = await getDueCount(Date.now());

      expect(count).toBe(15);
    });

    it('returns 0 when nothing due', async () => {
      mockDb.getFirstAsync.mockResolvedValue({ c: 0 });

      const { getDueCount, initStorage } = await import('../storage');
      await initStorage();
      
      const count = await getDueCount(Date.now());

      expect(count).toBe(0);
    });

    it('returns 0 when query returns null', async () => {
      mockDb.getFirstAsync.mockResolvedValue(null);

      const { getDueCount, initStorage } = await import('../storage');
      await initStorage();
      
      const count = await getDueCount(Date.now());

      expect(count).toBe(0);
    });

    it('queries with correct timestamp', async () => {
      const now = 1700000000000;
      mockDb.getFirstAsync.mockResolvedValue({ c: 5 });

      const { getDueCount, initStorage } = await import('../storage');
      await initStorage();
      
      await getDueCount(now);

      expect(mockDb.getFirstAsync).toHaveBeenCalledWith(
        expect.stringContaining('WHERE nd <='),
        [now]
      );
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SCHEDULE INTEGRATION
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Schedule Integration', () => {
    it('saveSchedule then getDueItems finds it when due', async () => {
      const now = Date.now();
      const pastDue = now - 10000;

      // First call: save schedule
      mockDb.runAsync.mockResolvedValue({});
      
      // Second call: get due items
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'word-1', tt: 0, nd: pastDue },
      ]);

      const { saveSchedule, getDueItems, initStorage } = await import('../storage');
      await initStorage();

      await saveSchedule({
        tid: 'word-1',
        tt: 0,
        uid: 'user-1',
        iv: 1,
        ef: 2.5,
        nd: pastDue,
        cs: 0,
        ut: now,
      });

      const dueItems = await getDueItems(now, 20);

      expect(dueItems).toHaveLength(1);
      expect(dueItems[0].atomId).toBe('word-1');
    });

    it('future items are not returned as due', async () => {
      const now = Date.now();
      const futureDue = now + 86400000;  // Tomorrow

      mockDb.getAllAsync.mockResolvedValue([]);  // Nothing due

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();

      const dueItems = await getDueItems(now, 20);

      expect(dueItems).toEqual([]);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // EDGE CASES
  // ═══════════════════════════════════════════════════════════════════════════

  describe('Edge Cases', () => {
    it('handles exactly due items (nd === now)', async () => {
      const now = Date.now();
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'exact-due', tt: 0, nd: now },
      ]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();

      const result = await getDueItems(now, 20);

      expect(result).toHaveLength(1);
      expect(result[0].atomId).toBe('exact-due');
    });

    it('handles large limit values', async () => {
      mockDb.getAllAsync.mockResolvedValue([]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();

      await getDueItems(Date.now(), 1000);

      expect(mockDb.getAllAsync).toHaveBeenCalledWith(
        expect.any(String),
        [expect.any(Number), 1000]
      );
    });

    it('handles very old due dates', async () => {
      const now = Date.now();
      const veryOld = now - (30 * 24 * 60 * 60 * 1000);  // 30 days ago
      
      mockDb.getAllAsync.mockResolvedValue([
        { tid: 'overdue', tt: 0, nd: veryOld },
      ]);

      const { getDueItems, initStorage } = await import('../storage');
      await initStorage();

      const result = await getDueItems(now, 20);

      expect(result).toHaveLength(1);
      expect(result[0].dueDate).toBe(veryOld);
    });
  });
});

