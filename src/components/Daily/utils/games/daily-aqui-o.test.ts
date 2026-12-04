import type { DailyDiscSet, ItemData } from '@types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDailyAquiOGames } from './daily-aqui-o';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const items: Dictionary<ItemData> = Object.fromEntries(
  Array.from({ length: 40 }, (_, index) => {
    const id = `item-${index}`;
    return [id, { id, name: { pt: id, en: id }, decks: ['thing'] }];
  }),
);
const makeSet = (id: string): DailyDiscSet => ({
  id,
  title: { pt: id, en: id },
  itemsIds: Object.keys(items).slice(0, 25),
});
const sets = { a: makeSet('a'), b: makeSet('b'), white: makeSet('white') };

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyAquiOGames', () => {
  it('reserves fresh sets for weekdays and uses safe distinct items on weekends', () => {
    const history = makeHistory({ latestDate: '2026-10-15', used: ['white'] });
    const resources = {
      ...items,
      unsafe: { id: 'unsafe', name: { pt: 'unsafe', en: 'unsafe' }, decks: ['thing'], nsfw: true },
      other: { id: 'other', name: { pt: 'other', en: 'other' }, decks: ['other'] },
    };
    const original = structuredClone({ history, sets, resources });
    const result = buildDailyAquiOGames(4, history, sets, resources);
    expectBatch(result.entries, ['2026-10-16', '2026-10-17', '2026-10-18', '2026-10-19'], history, 'aqui-o');
    expect(result.errors).toEqual([]);
    expect([...result.historyUpdate.used].sort()).toEqual(['a', 'b']);
    for (const entry of Object.values(result.entries)) {
      const weekend = entry.id === '2026-10-17' || entry.id === '2026-10-18';
      expect(entry.itemsIds[0]).toBe('0');
      expect(entry.itemsIds).toHaveLength(weekend ? 36 : 21);
      expect(new Set(entry.itemsIds).size).toBe(entry.itemsIds.length);
      expect(entry.itemsIds).not.toContain('unsafe');
      expect(entry.itemsIds).not.toContain('other');
      if (weekend) {
        expect(entry.setId).toBe('special');
        expect(entry.title.en).toBe('Weekend Special');
      } else {
        expect(['a', 'b']).toContain(entry.setId);
        expect(entry.itemsIds.slice(1).every((id) => sets.a.itemsIds.includes(id))).toBe(true);
      }
    }
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2026-10-19',
      latestNumber: 44,
      updateType: 'add',
    });
    expect({ history, sets, resources }).toEqual(original);
  });

  it('uses the white set on New Year even when it is historical', () => {
    const result = buildDailyAquiOGames(2, makeHistory({ used: ['white'] }), sets, items);
    expect(result.entries['2027-01-01'].setId).not.toBe('white');
    const special = buildDailyAquiOGames(
      1,
      makeHistory({ latestDate: '2025-12-31', used: ['white'] }),
      sets,
      items,
    );
    expect(special.entries['2026-01-01'].setId).toBe('white');
    expect(special.historyUpdate.used).toEqual(['white']);
  });

  it('cycles exhausted curated sets and emits one replace warning for the batch', () => {
    const result = buildDailyAquiOGames(
      3,
      makeHistory({ latestDate: '2026-10-11', used: ['a'] }),
      { a: sets.a },
      items,
    );
    expect(result.errors).toEqual(['Not enough fresh aqui-o sets left. Recycling historical data.']);
    expect(result.historyUpdate.used).toEqual(['a', 'a', 'a']);
    expect(result.historyUpdate.updateType).toBe('replace');
  });

  it('does not recycle a historical curated pool for a weekend-only batch', () => {
    const result = buildDailyAquiOGames(
      2,
      makeHistory({ latestDate: '2026-10-16', used: Object.keys(sets) }),
      sets,
      items,
    );
    expect(result.errors).toEqual([]);
    expect(result.historyUpdate.used).toEqual([]);
    expect(result.historyUpdate.updateType).toBe('add');
  });

  it.each(['items', 'sets'] as const)('reports insufficient %s without consuming history', (missing) => {
    const history = makeHistory();
    const result = buildDailyAquiOGames(
      1,
      history,
      missing === 'sets' ? {} : sets,
      missing === 'items' ? {} : items,
    );
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([expect.stringContaining('Critical:')]);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('filters incomplete curated sets before selecting a weekday board', () => {
    const result = buildDailyAquiOGames(
      1,
      makeHistory(),
      {
        valid: sets.a,
        short: { ...sets.a, id: 'short', itemsIds: Array(19).fill('item-0') },
      },
      items,
    );
    expect(result.errors).toEqual([]);
    expect(result.entries['2026-12-31'].setId).toBe('a');
  });

  it('rejects 34 eligible weekend items but accepts exactly 35', () => {
    const eligible = Object.entries(items);
    const history = makeHistory({ latestDate: '2026-10-16' });
    const insufficient = buildDailyAquiOGames(1, history, sets, Object.fromEntries(eligible.slice(0, 34)));
    expect(insufficient.entries).toEqual({});
    expect(insufficient.errors).toEqual([
      'Critical: Not enough safe/valid items to generate weekend specials.',
    ]);
    expectUnchangedHistory(insufficient.historyUpdate, history);
    const sufficient = buildDailyAquiOGames(1, history, sets, Object.fromEntries(eligible.slice(0, 35)));
    expect(sufficient.errors).toEqual([]);
    expect(sufficient.entries['2026-10-17'].itemsIds).toHaveLength(36);
  });

  it('does not consume resources for zero games', () => {
    const history = makeHistory();
    const result = buildDailyAquiOGames(
      0,
      history,
      { ...sets, short: { ...sets.a, id: 'short', itemsIds: [''] } },
      items,
    );
    expect(result.errors).toEqual([]);
    expect(result.entries).toEqual({});
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
