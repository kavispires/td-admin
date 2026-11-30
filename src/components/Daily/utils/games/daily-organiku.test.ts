import type { ItemGroupData } from '@types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyOrganikuGames, type DailyOrganikuEntry } from './daily-organiku';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const group = (id: string, count = 7): ItemGroupData => ({
  id,
  name: { pt: `grupo ${id}`, en: `group ${id}` },
  keywords: '',
  itemsIds: Array.from({ length: count }, (_, index) => `${id}-${index}`),
});

/** Counts at most two completions without consulting the unrevealed solution. */
const countCompletions = (entry: DailyOrganikuEntry) => {
  const size = entry.itemsIds.length;
  const board = entry.grid.map((value, index) =>
    entry.defaultRevealedIndexes.includes(index) ? entry.itemsIds.indexOf(value) : -1,
  );
  let visits = 0;
  const search = (): number => {
    if (++visits > 10000) throw new Error('Independent solver exceeded its search budget');
    let target = -1;
    let choices = Array.from({ length: size + 1 }, (_, index) => index);
    for (let index = 0; index < board.length; index++) {
      if (board[index] !== -1) continue;
      const row = Math.floor(index / size);
      const col = index % size;
      const candidates = Array.from({ length: size }, (_, value) => value).filter(
        (value) =>
          !board.some(
            (other, position) =>
              other === value && (Math.floor(position / size) === row || position % size === col),
          ),
      );
      if (candidates.length === 0) return 0;
      if (candidates.length < choices.length) {
        choices = candidates;
        target = index;
      }
    }
    if (target === -1) return 1;
    let count = 0;
    for (const value of choices) {
      board[target] = value;
      count += search();
      if (count >= 2) break;
    }
    board[target] = -1;
    return Math.min(2, count);
  };
  return search();
};

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyOrganikuGames', () => {
  it.each([1, 42, 99])('generates uniquely completable 5x5 and 6x6 Latin squares (seed %i)', (seed) => {
    resetRandomness(seed);
    const history = makeHistory({ latestDate: '2026-10-15', used: ['old'] });
    const groups: Dictionary<ItemGroupData> = {
      old: group('old'),
      a: group('a'),
      b: group('b'),
      short: group('short', 5),
    };
    const original = structuredClone({ history, groups });
    const result = buildDailyOrganikuGames(2, history, 'en', groups);
    expectBatch(result.entries, ['2026-10-16', '2026-10-17'], history, 'organiku');
    expect(result.errors).toEqual([]);
    expect([...result.historyUpdate.used].sort()).toEqual(['a', 'b']);
    for (const entry of Object.values(result.entries)) {
      const size = entry.id === '2026-10-16' ? 5 : 6;
      expect(entry.itemsIds).toHaveLength(size);
      expect(new Set(entry.itemsIds).size).toBe(size);
      expect(entry.title).toBe(`Group ${entry.setId}`);
      expect(entry.itemsIds.every((id) => groups[entry.setId].itemsIds.includes(id))).toBe(true);
      expect(entry.grid).toHaveLength(size * size);
      for (let index = 0; index < size; index++) {
        expect(entry.grid.slice(index * size, (index + 1) * size).sort()).toEqual([...entry.itemsIds].sort());
        expect(entry.grid.filter((_, position) => position % size === index).sort()).toEqual(
          [...entry.itemsIds].sort(),
        );
      }
      expect(new Set(entry.defaultRevealedIndexes).size).toBe(entry.defaultRevealedIndexes.length);
      expect(
        entry.defaultRevealedIndexes.every(
          (index) => Number.isInteger(index) && index >= 0 && index < size * size,
        ),
      ).toBe(true);
      expect(countCompletions(entry)).toBe(1);
    }
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2026-10-17',
      latestNumber: 42,
      updateType: 'add',
    });
    expect({ history, groups }).toEqual(original);
  });

  it('repeats a historical group safely when there are not enough fresh groups', () => {
    const result = buildDailyOrganikuGames(3, makeHistory({ used: ['a'] }), 'pt', { a: group('a') });
    expect(result.historyUpdate.used).toEqual(['a', 'a', 'a']);
    expect(result.errors).toEqual(['Not enough fresh organiku groups left. Recycling historical data.']);
    expect(Object.values(result.entries).every((entry) => entry.title === 'Grupo a')).toBe(true);
  });

  it('rejects groups too small for a weekend without advancing history', () => {
    const history = makeHistory();
    const result = buildDailyOrganikuGames(1, history, 'pt', { short: group('short', 5) });
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['Critical: No valid Organiku groups (>= 6 items) found in the database.']);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('does not build a grid for an empty batch', () => {
    const history = makeHistory();
    const result = buildDailyOrganikuGames(0, history, 'pt', { a: group('a') });
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
