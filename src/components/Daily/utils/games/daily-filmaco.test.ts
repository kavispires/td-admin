import type { DailyMovieSet } from '@types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyFilmacoGames } from './daily-filmaco';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const movie = (id: string, year = 2000, itemsIds = [`${id}-1`, `${id}-2`]): DailyMovieSet => ({
  id,
  title: `Film ${id}`,
  year,
  itemsIds,
});
const movies: Dictionary<DailyMovieSet> = {
  oldA: movie('oldA'),
  oldB: movie('oldB'),
  freshA: movie('freshA'),
  freshB: movie('freshB'),
};

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyFilmacoGames', () => {
  it('keeps fresh weekday movies and prioritizes historical same-year weekend pairs', () => {
    const history = makeHistory({ latestDate: '2026-10-15', used: ['oldA', 'oldB'] });
    const original = structuredClone({ history, movies });
    const result = buildDailyFilmacoGames(4, history, movies);
    expectBatch(result.entries, ['2026-10-16', '2026-10-17', '2026-10-18', '2026-10-19'], history, 'filmaco');
    const weekdays = [result.entries['2026-10-16'], result.entries['2026-10-19']];
    expect(weekdays.map((entry) => entry.setId).sort()).toEqual(['freshA', 'freshB']);
    for (const entry of weekdays) {
      expect(entry.isDoubleFeature).toBe(false);
      expect(entry.itemsIds).toEqual(movies[entry.setId].itemsIds);
    }
    for (const date of ['2026-10-17', '2026-10-18']) {
      const entry = result.entries[date];
      expect(entry.isDoubleFeature).toBe(true);
      expect(entry.year).toBe(2000);
      expect([...entry.itemsIds].sort()).toEqual([...movies.oldA.itemsIds, ...movies.oldB.itemsIds].sort());
      expect(entry.title).toContain(movies.oldA.title);
      expect(entry.title).toContain(movies.oldB.title);
    }
    expect(result.historyUpdate.used.filter((id) => id.startsWith('df-'))).toEqual([]);
    expect(result.historyUpdate.used.filter((id) => id === 'oldA')).toHaveLength(2);
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2026-10-19',
      latestNumber: 44,
      updateType: 'add',
    });
    expect({ history, movies }).toEqual(original);
  });

  it('falls back to a same-year database pair when history has no suitable pair', () => {
    const result = buildDailyFilmacoGames(1, makeHistory({ latestDate: '2026-10-16' }), {
      a: movie('a', 2001),
      b: movie('b', 2001),
      lonely: movie('lonely', 2002),
    });
    const entry = result.entries['2026-10-17'];
    expect(result.errors).toEqual([]);
    expect(entry.year).toBe(2001);
    expect([...result.historyUpdate.used].sort()).toEqual(['a', 'b']);
  });

  it('deduplicates items when only overlapping same-year movies are available', () => {
    const result = buildDailyFilmacoGames(1, makeHistory({ latestDate: '2026-10-16' }), {
      a: movie('a', 2001, ['shared', 'a']),
      b: movie('b', 2001, ['shared', 'b']),
    });
    expect(result.entries['2026-10-17'].itemsIds.sort()).toEqual(['a', 'b', 'shared']);
    expect(new Set(result.historyUpdate.used).size).toBe(2);
  });

  it('filters empty movies and recycles historical weekdays', () => {
    const result = buildDailyFilmacoGames(1, makeHistory({ used: ['oldA'] }), {
      oldA: movies.oldA,
      empty: movie('empty', 2000, ['']),
    });
    expect(result.entries['2026-12-31'].setId).toBe('oldA');
    expect(result.errors).toEqual(['Not enough unused films. Recycling historical data.']);
  });

  it('reports an impossible double feature rather than duplicating a single movie', () => {
    const history = makeHistory({ latestDate: '2026-10-16' });
    const result = buildDailyFilmacoGames(1, history, { a: movie('a') });
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['No filmaço sets left to generate day 2026-10-17']);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('rejects empty resources without consuming history', () => {
    const history = makeHistory();
    const result = buildDailyFilmacoGames(1, history, {});
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['Critical: No valid Filmaço sets found.']);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('leaves history untouched for zero games', () => {
    const history = makeHistory();
    const result = buildDailyFilmacoGames(0, history, movies);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
