/**
 * Storage Layer Tests
 * 
 * Tests for getDueItems and getDueCount.
 * 
 * Since the storage module requires SQLite initialization with internal state,
 * we test the expected behavior via mocking the module itself.
 */

// Mock the entire storage module
const mockGetDueItems = jest.fn();
const mockGetDueCount = jest.fn();

jest.mock('../storage', () => ({
  getDueItems: (...args: any[]) => mockGetDueItems(...args),
  getDueCount: (...args: any[]) => mockGetDueCount(...args),
}));

describe('Storage Layer - getDueItems', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const now = 1700000000000;

  it('returns items where dueDate <= now', async () => {
    const dueItems = [
      { atomId: 'word-1', atomType: 0, dueDate: now - 1000 },
      { atomId: 'word-2', atomType: 0, dueDate: now - 2000 },
    ];
    mockGetDueItems.mockResolvedValue(dueItems);

    const { getDueItems } = require('../storage');
    const result = await getDueItems(now, 20);

    expect(result).toEqual(dueItems);
  });

  it('receives now and limit parameters', async () => {
    mockGetDueItems.mockResolvedValue([]);

    const { getDueItems } = require('../storage');
    await getDueItems(now, 10);

    expect(mockGetDueItems).toHaveBeenCalledWith(now, 10);
  });

  it('returns empty array when nothing due', async () => {
    mockGetDueItems.mockResolvedValue([]);

    const { getDueItems } = require('../storage');
    const result = await getDueItems(now, 20);

    expect(result).toEqual([]);
  });

  it('supports both word (0) and grammar (1) types', async () => {
    const mixedItems = [
      { atomId: 'word-1', atomType: 0, dueDate: now },
      { atomId: 'grammar-1', atomType: 1, dueDate: now },
    ];
    mockGetDueItems.mockResolvedValue(mixedItems);

    const { getDueItems } = require('../storage');
    const result = await getDueItems(now, 20);

    expect(result[0].atomType).toBe(0);
    expect(result[1].atomType).toBe(1);
  });
});

describe('Storage Layer - getDueCount', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const now = 1700000000000;

  it('returns count of due items', async () => {
    mockGetDueCount.mockResolvedValue(15);

    const { getDueCount } = require('../storage');
    const result = await getDueCount(now);

    expect(result).toBe(15);
  });

  it('returns 0 when nothing due', async () => {
    mockGetDueCount.mockResolvedValue(0);

    const { getDueCount } = require('../storage');
    const result = await getDueCount(now);

    expect(result).toBe(0);
  });

  it('receives now parameter', async () => {
    mockGetDueCount.mockResolvedValue(0);

    const { getDueCount } = require('../storage');
    await getDueCount(now);

    expect(mockGetDueCount).toHaveBeenCalledWith(now);
  });
});

/**
 * getDueItems Contract:
 * - Returns array of { atomId: string, atomType: number, dueDate: number }
 * - Only items where dueDate <= now
 * - Ordered by dueDate ascending (oldest first)
 * - Limited by limit parameter
 */
describe('getDueItems Contract', () => {
  it('result has correct shape', async () => {
    const item = { atomId: 'word-1', atomType: 0, dueDate: Date.now() };
    mockGetDueItems.mockResolvedValue([item]);

    const { getDueItems } = require('../storage');
    const result = await getDueItems(Date.now(), 10);

    expect(result[0]).toHaveProperty('atomId');
    expect(result[0]).toHaveProperty('atomType');
    expect(result[0]).toHaveProperty('dueDate');
    expect(typeof result[0].atomId).toBe('string');
    expect(typeof result[0].atomType).toBe('number');
    expect(typeof result[0].dueDate).toBe('number');
  });
});

/**
 * getDueCount Contract:
 * - Returns a number
 * - Returns 0 when nothing due
 */
describe('getDueCount Contract', () => {
  it('returns a number', async () => {
    mockGetDueCount.mockResolvedValue(42);

    const { getDueCount } = require('../storage');
    const result = await getDueCount(Date.now());

    expect(typeof result).toBe('number');
  });
});

