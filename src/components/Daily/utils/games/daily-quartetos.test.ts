import type { DailyQuartetSet, ItemGroupData } from '@types';
import { SEPARATOR } from '@utils/constants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import {
  buildDailyQuartetosGames,
  buildDailyQuartetosGamesRandom,
  type DailyQuartetosEntry,
} from './daily-quartetos';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const quartet = (
  id: string,
  itemsIds = Array.from({ length: 4 }, (_, index) => `${id}-${index}`),
  level = 1,
): DailyQuartetSet => ({
  id,
  title: `Set ${id}`,
  itemsIds,
  level,
});
const groups: Dictionary<ItemGroupData> = {
  wildcard: {
    id: 'wildcard',
    name: { pt: 'curinga', en: 'wildcard' },
    keywords: '',
    itemsIds: Array.from({ length: 10 }, (_, index) => `wild-${index}`),
  },
};
const curated: Dictionary<DailyQuartetSet> = Object.fromEntries(
  Array.from({ length: 8 }, (_, index) => [`set-${index}`, quartet(`set-${index}`, undefined, index % 4)]),
);
const legacySets: Dictionary<DailyQuartetSet> = {
  reference: quartet('reference', ['p0', 'p1', 'p2', 'p3']),
  ...Object.fromEntries(
    Array.from({ length: 8 }, (_, index) => {
      const id = `related-${index}`;
      return [
        id,
        quartet(
          id,
          [`p${Math.floor(index / 2)}`, ...Array.from({ length: 4 }, (_, item) => `${id}-${item}`)],
          index % 4,
        ),
      ];
    }),
  ),
};

const expectBoard = (entry: DailyQuartetosEntry, sources: Dictionary<DailyQuartetSet>) => {
  expect(entry.sets).toHaveLength(4);
  expect(entry.grid).toHaveLength(16);
  expect(new Set(entry.grid).size).toBe(16);
  expect(entry.sets.map((set) => set.level)).toEqual([0, 1, 2, 3]);
  expect([...entry.grid].sort()).toEqual(entry.sets.flatMap((set) => set.itemsIds).sort());
  expect(entry.setId.split(SEPARATOR).sort()).toEqual(entry.sets.map((set) => set.id).sort());
  for (const set of entry.sets) {
    expect(set.itemsIds).toHaveLength(4);
    const source = sources[set.id] ?? groups[set.id];
    expect(source).toBeDefined();
    expect(set.itemsIds.every((id) => source.itemsIds.includes(id))).toBe(true);
  }
  const difficulty = Math.ceil(entry.sets.reduce((sum, set) => sum + (sources[set.id]?.level ?? 1), 0) / 4);
  expect(entry.difficulty).toBe(difficulty);
};

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyQuartetosGamesRandom', () => {
  it('builds disjoint fresh batches with localized wildcard groups and aligned history', () => {
    const history = makeHistory();
    const resources = {
      ...curated,
      flagged: { ...quartet('flagged'), flagged: true },
      short: quartet('short', ['x']),
    };
    const original = structuredClone({ history, resources, groups });
    const result = buildDailyQuartetosGamesRandom(2, history, 'en', resources, groups);
    expect(result.errors).toEqual([]);
    expectBatch(result.entries, ['2026-12-31', '2027-01-01'], history, 'quartetos');
    for (const entry of Object.values(result.entries)) {
      expectBoard(entry, resources);
      expect(entry.sets.find((set) => set.id === 'wildcard')?.title).toBe('Wildcard*');
      expect(entry.sets.some((set) => ['flagged', 'short'].includes(set.id))).toBe(false);
    }
    const curatedIds = result.historyUpdate.used.filter((id) => id !== 'wildcard');
    expect(new Set(curatedIds).size).toBe(6);
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2027-01-01',
      latestNumber: 42,
      updateType: 'add',
    });
    expect({ history, resources, groups }).toEqual(original);
  });

  it('uses a fourth disjoint curated set when no safe wildcard exists', () => {
    const collidingGroup = {
      ...groups.wildcard,
      itemsIds: Object.values(curated).flatMap((set) => set.itemsIds),
    };
    const result = buildDailyQuartetosGamesRandom(1, makeHistory(), 'pt', curated, {
      collision: collidingGroup,
    });
    expect(result.errors).toEqual([]);
    const entry = result.entries['2026-12-31'];
    expectBoard(entry, curated);
    expect(entry.sets.every((set) => set.id.startsWith('set-'))).toBe(true);
  });

  it('recycles historical sets while still making a complete board', () => {
    const result = buildDailyQuartetosGamesRandom(
      1,
      makeHistory({ used: Object.keys(curated) }),
      'pt',
      curated,
      groups,
    );
    expectBoard(result.entries['2026-12-31'], curated);
    expect(result.errors).toEqual(['Not enough fresh sets. Recycling historical data.']);
  });

  it('reports an incomplete board when neither wildcard nor fourth curated set is usable', () => {
    const result = buildDailyQuartetosGamesRandom(1, makeHistory(), 'pt', { a: quartet('a') }, {});
    expect(result.entries).toEqual({});
    expect(result.errors).toContain(
      'Kaboom! Complete data exhaustion. Cannot complete a 4x4 grid for day 1.',
    );
  });
});

describe('buildDailyQuartetosGames (legacy)', () => {
  it('builds disjoint related sets around a perfect reference and a safe wildcard', () => {
    const history = makeHistory();
    const original = structuredClone({ history, legacySets, groups });
    const result = buildDailyQuartetosGames(1, history, 'pt', legacySets, groups);
    expect(result.errors).toEqual([]);
    expectBatch(result.entries, ['2026-12-31'], history, 'quartetos');
    expectBoard(result.entries['2026-12-31'], legacySets);
    expect(result.entries['2026-12-31'].sets.find((set) => set.id === 'wildcard')?.title).toBe('Curinga*');
    expect([...result.historyUpdate.used].sort()).toEqual(
      result.entries['2026-12-31'].sets.map((set) => set.id).sort(),
    );
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2026-12-31',
      latestNumber: 41,
      updateType: 'add',
    });
    expect({ history, legacySets, groups }).toEqual(original);
  });

  it('does not use a historical perfect reference', () => {
    const history = makeHistory({ used: ['reference'] });
    const result = buildDailyQuartetosGames(1, history, 'pt', legacySets, groups);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['No perfect sets found for Quartetos game']);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('bounds its search when no related sets exist', () => {
    const result = buildDailyQuartetosGames(1, makeHistory(), 'pt', { a: quartet('a') }, groups);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['Failed to find 3 valid sets for day 1']);
  });

  it('reports unavailable safe wildcard groups', () => {
    const result = buildDailyQuartetosGames(1, makeHistory(), 'pt', legacySets, {
      unsafe: { ...groups.wildcard, nsfw: true },
    });
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['No eligible group found for Quartetos game']);
  });
});

describe.each([buildDailyQuartetosGames, buildDailyQuartetosGamesRandom])(
  '%s common batch boundaries',
  (build) => {
    it('does not consume sets for an empty batch', () => {
      const history = makeHistory();
      const result = build(0, history, 'pt', curated, groups);
      expect(result.entries).toEqual({});
      expect(result.errors).toEqual([]);
      expectUnchangedHistory(result.historyUpdate, history);
    });

    it('reports an empty set library without advancing history', () => {
      const history = makeHistory();
      const result = build(1, history, 'pt', {}, groups);
      expect(result.entries).toEqual({});
      expect(result.errors).toHaveLength(1);
      expectUnchangedHistory(result.historyUpdate, history);
    });
  },
);
