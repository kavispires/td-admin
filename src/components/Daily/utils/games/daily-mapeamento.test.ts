import type { DailyLocationSet } from '@types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyMapeamentoGames } from './daily-mapeamento';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const locations: Dictionary<DailyLocationSet> = Object.fromEntries(
  ['oldest', 'recent', 'fresh'].map((id) => [
    id,
    { id, location: `Location ${id}`, clues: ['one', 'two', 'three', 'four', 'five'] },
  ]),
);

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyMapeamentoGames', () => {
  it('preserves location, clue ordering and language, selecting fresh before LRU history', () => {
    const history = makeHistory({ used: ['oldest', 'recent'] });
    const original = structuredClone({ locations, history });
    const result = buildDailyMapeamentoGames(3, history, locations, 'en');
    expectBatch(result.entries, ['2026-12-31', '2027-01-01', '2027-01-02'], history, 'mapeamento');
    expect(Object.values(result.entries).map((entry) => entry.setId)).toEqual(['fresh', 'oldest', 'recent']);
    for (const entry of Object.values(result.entries)) {
      expect(entry.location).toBe(locations[entry.setId].location);
      expect(entry.clues).toEqual(locations[entry.setId].clues);
      expect(entry.language).toBe('en');
    }
    expect(result.errors).toEqual(['Not enough fresh locations. Recycling historical data.']);
    expect(result.historyUpdate).toEqual({
      latestDate: '2027-01-02',
      latestNumber: 43,
      used: ['fresh', 'oldest', 'recent'],
      updateType: 'add',
    });
    expect({ locations, history }).toEqual(original);
  });

  it('does not recycle when enough fresh locations exist', () => {
    const result = buildDailyMapeamentoGames(2, makeHistory(), locations, 'pt');
    expect(result.errors).toEqual([]);
    expect(new Set(result.historyUpdate.used).size).toBe(2);
  });

  it('fills a batch larger than the database by cycling the fallback pool', () => {
    const result = buildDailyMapeamentoGames(5, makeHistory(), { fresh: locations.fresh }, 'pt');
    expect(result.historyUpdate.used).toEqual(Array(5).fill('fresh'));
    expect(Object.keys(result.entries)).toHaveLength(5);
    expect(result.errors).toHaveLength(1);
  });

  it('reports an empty database without advancing history', () => {
    const history = makeHistory();
    const result = buildDailyMapeamentoGames(1, history, {}, 'pt');
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['Critical: No mapeamento locations found in the database.']);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('leaves history untouched for zero games', () => {
    const history = makeHistory();
    const result = buildDailyMapeamentoGames(0, history, locations, 'pt');
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
