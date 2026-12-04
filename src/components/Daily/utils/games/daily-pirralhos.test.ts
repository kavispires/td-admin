import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyPirralhosGames, generatePuzzle, getPuzzleById } from './daily-pirralhos';

const { sampleMock } = vi.hoisted(() => ({
  sampleMock: vi.fn((items: number[]) => items[Math.floor(Math.random() * items.length)]),
}));

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({
  useParsedHistory: vi.fn(),
}));
vi.mock('./debug-daily', () => ({
  debugDailyStore: { state: { pirralhos: false } },
}));
vi.mock('lodash', async (importOriginal) => {
  const { default: actual } = await importOriginal<{ default: typeof import('lodash') }>();
  return {
    ...actual,
    default: actual,
    sampleSize: <T>(items: T[], count: number) => items.slice(0, count),
    sample: sampleMock,
  };
});

describe('buildDailyPirralhosGames', () => {
  beforeEach(() => resetRandomness());

  it.each([
    ['2026-10-12', 5, 1],
    ['2026-10-12', 5, 2],
    ['2026-10-12', 6, 1],
    ['2026-10-12', 6, 2],
    ['2026-10-16', 6, 2],
    ['2026-10-16', 6, 3],
    ['2026-10-16', 7, 2],
    ['2026-10-16', 7, 3],
    ['2026-10-17', 4, 1],
    ['2026-10-17', 5, 3],
    ['2026-10-17', 6, 3],
    ['2026-10-17', 7, 3],
  ] as const)('generates after %s with %i kids at difficulty %i', (latestDate, kids, difficulty) => {
    if (latestDate !== '2026-10-12') {
      sampleMock.mockReturnValueOnce(5).mockReturnValueOnce(1);
    }
    sampleMock.mockReturnValueOnce(kids).mockReturnValueOnce(difficulty);
    const result = buildDailyPirralhosGames(1, makeHistory({ latestDate }));
    expect(result.errors).toEqual([]);
    const [entry] = Object.values(result.entries);
    expect(entry.kids).toHaveLength(kids);
    const liarCounts =
      difficulty === 1
        ? [1]
        : difficulty === 2
          ? kids <= 5
            ? [1, 2]
            : [3, 4]
          : kids <= 5
            ? [2, 3]
            : [2, 3, 4];
    expect(liarCounts).toContain(entry.liarsIds.length);
    expect(getPuzzleById(entry.hashId)).toMatchObject({
      culpritId: entry.culpritId,
      liarsIds: entry.liarsIds,
      difficulty: entry.difficulty,
    });
  });

  it('builds a full week of reconstructable puzzles with valid kids, liars and history', () => {
    const history = makeHistory({ latestDate: '2026-10-11' });
    const original = structuredClone(history);
    const result = buildDailyPirralhosGames(7, history);
    expect(result.errors).toEqual([]);
    expectBatch(
      result.entries,
      ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18'],
      history,
      'pirralhos',
    );
    const allowedSizes = [[3], [5, 6], [5, 6], [5, 6], [5, 6], [6, 7], [4, 5, 6, 7]];
    Object.values(result.entries).forEach((entry, index) => {
      expect(allowedSizes[index]).toContain(entry.kids.length);
      const kidIds = entry.kids.map((kid) => kid.kidId);
      expect(new Set(kidIds).size).toBe(kidIds.length);
      expect(kidIds).toContain(entry.culpritId);
      expect(entry.liarsIds.every((id) => kidIds.includes(id))).toBe(true);
      expect(new Set(entry.liarsIds).size).toBe(entry.liarsIds.length);
      expect(entry.possibleLiars).toBeGreaterThanOrEqual(0);
      expect(entry.possibleLiars).toBeLessThan(entry.kids.length);
      if (index === 0) {
        expect(entry.liarsIds).toEqual([]);
        expect([0, 1]).toContain(entry.possibleLiars);
      }
      if (entry.liarsIds.length === 3) expect([2, 3]).toContain(entry.possibleLiars);
      if (entry.liarsIds.length === 4) expect(entry.possibleLiars).toBe(4);
      expect(entry.difficulty).toBeGreaterThanOrEqual(1);
      expect(entry.difficulty).toBeLessThanOrEqual(100);
      const reconstructed = getPuzzleById(entry.hashId);
      expect(reconstructed).toMatchObject({
        kids: entry.kids,
        culpritId: entry.culpritId,
        liarsIds: entry.liarsIds,
        possibleLiars: entry.possibleLiars,
        difficulty: entry.difficulty,
      });
    });
    expect(new Set(result.historyUpdate.used).size).toBe(7);
    expect(result.historyUpdate).toEqual({
      latestDate: '2026-10-18',
      latestNumber: 47,
      used: Object.values(result.entries).map((entry) => entry.hashId),
      updateType: 'add',
    });
    expect(history).toEqual(original);
  });

  it('avoids a historical hash even when generation starts from the same random seed', () => {
    const history = makeHistory({ latestDate: '2026-10-11' });
    const first = buildDailyPirralhosGames(1, history);
    expect(first.errors).toEqual([]);
    resetRandomness();
    const second = buildDailyPirralhosGames(1, { ...history, used: first.historyUpdate.used });
    expect(second.errors).toEqual([]);
    expect(second.entries['2026-10-12'].hashId).not.toBe(first.entries['2026-10-12'].hashId);
  });

  it('reports a failed day and continues generating later days', () => {
    vi.spyOn(Math, 'random').mockImplementationOnce(() => {
      throw new Error('Random source failed');
    });
    const result = buildDailyPirralhosGames(2, makeHistory({ latestDate: '2026-10-11' }));
    expect(result.errors).toEqual(['Day 2026-10-12: Random source failed']);
    expect(Object.keys(result.entries)).toEqual(['2026-10-13']);
    expect(result.historyUpdate.used).toEqual([result.entries['2026-10-13'].hashId]);
  });

  it('does not consume hashes for zero games', () => {
    const history = makeHistory();
    const result = buildDailyPirralhosGames(0, history);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Pirralhos possible liar counts', () => {
  it.each([
    [5, 3, 0.99],
    [6, 2, 0],
    [6, 3, 0.5],
    [7, 2, 0],
    [7, 3, 0.5],
  ])(
    'limits three actual liars to two or three possible liars with %i kids at difficulty %i',
    (kids, difficulty, liarSelection) => {
      for (const [varianceSelection, expectedCount] of [
        [0, 2],
        [0.99, 3],
      ]) {
        let seed = 42;
        const random = vi.spyOn(Math, 'random').mockImplementation(() => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 4294967296;
        });
        random.mockReturnValueOnce(liarSelection).mockReturnValueOnce(varianceSelection);

        const puzzle = generatePuzzle(kids, difficulty);

        expect(puzzle.liarsIds).toHaveLength(3);
        expect(puzzle.possibleLiars).toBe(expectedCount);
        expect(getPuzzleById(puzzle.hashId).difficulty).toBe(puzzle.difficulty);
        random.mockRestore();
      }
    },
  );
});

describe('Pirralhos difficulty scoring', () => {
  it('does not penalize compatible relative-gender statements by opposite-gender speakers', () => {
    const puzzle = getPuzzleById(globalThis.btoa('231,232,233,234,235|1|3|3|3,233-9-13-7,124-8'));

    expect(puzzle.difficulty).toBe(52);
  });

  it('does not treat proximity statements about different neighbors as contradictions', () => {
    const puzzle = getPuzzleById(
      globalThis.btoa('231,232,233,234,235,236,237|1|3|3|3,234-0,234-1,237-13-11-8-12'),
    );

    expect(puzzle.difficulty).toBe(43);
  });

  it('increases the score for a misleading displayed liar count without changing the solution', () => {
    const exact = getPuzzleById(
      globalThis.btoa('231,232,233,234,235,236,237|1|3|3|3,234-0,234-1,237-13-11-8-12'),
    );
    const misleading = getPuzzleById(
      globalThis.btoa('231,232,233,234,235,236,237|1|3|2|3,234-0,234-1,237-13-11-8-12'),
    );

    expect(misleading.culpritId).toBe(exact.culpritId);
    expect(misleading.liarsIds).toEqual(exact.liarsIds);
    expect(misleading.difficulty).toBe(exact.difficulty + 10);
  });
});
