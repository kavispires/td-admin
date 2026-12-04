import type { DailyDiagramItemData, DailyDiagramRuleData } from '@types';
import { parseDiagramRuleId } from '@utils/diagram-items';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyHistory } from '../types';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyConjuntosGames, useDailyConjuntosGames } from './daily-conjuntos';

const queryMocks = vi.hoisted(() => ({
  resourceError: new Error('Failed to load Diagram items.'),
  useResource: vi.fn(),
  useQuery: vi.fn(),
}));

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({
  useParsedHistory: () => [{ latestDate: '2026-10-15', latestNumber: 10, used: [], reset: 0 }],
}));
vi.mock('@hooks/useTDResource', () => ({ useTDResource: queryMocks.useResource }));
vi.mock('@tanstack/react-query', () => ({ useQuery: queryMocks.useQuery }));
vi.mock('./debug-daily', () => ({
  debugDailyStore: { state: { conjuntos: false } },
}));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const makeFixtures = (pairs = 1) => {
  const rules: Dictionary<DailyDiagramRuleData> = Object.fromEntries(
    Array.from({ length: pairs * 2 }, (_, index) => {
      const id = `ddr-${index + 1}-pt`;
      return [
        id,
        {
          id,
          title: `Rule ${index + 1}`,
          level: (index % 2) + 1,
          type: index % 2 ? 'count' : 'contains',
          method: 'manual',
          updatedAt: 100,
        },
      ];
    }),
  );
  const items: Dictionary<DailyDiagramItemData> = Object.fromEntries(
    Array.from({ length: pairs * 30 }, (_, index) => {
      const pair = Math.floor(index / 30);
      const position = index % 30;
      const itemId = String(index);
      return [
        itemId,
        {
          itemId,
          name: `thing-${index}`,
          updatedAt: 100,
          rules:
            position < 10 ? [pair * 2 + 1] : position < 20 ? [pair * 2 + 2] : [pair * 2 + 1, pair * 2 + 2],
        },
      ];
    }),
  );
  return { rules, items };
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Conjuntos numeric Diagram items', () => {
  it('matches numeric item memberships to full-ID rules and preserves game payloads and history', () => {
    const { rules, items } = makeFixtures();
    const history = { latestDate: '2026-10-15', latestNumber: 10, used: [], reset: 0 };

    let call = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => (++call % 2 === 0 ? 0.75 : 0.25));
    const original = structuredClone(items);
    const result = buildDailyConjuntosGames(1, history, rules, items);

    expect(result.errors).toEqual([]);
    expect(Object.keys(result.entries)).toEqual(['2026-10-16']);
    expect(result.historyUpdate.used.sort()).toEqual(['ddr-1-pt', 'ddr-2-pt']);
    const entry = result.entries['2026-10-16'];
    const rule1 = parseDiagramRuleId(entry.rule1.id);
    const rule2 = parseDiagramRuleId(entry.rule2.id);
    expect(entry.things).toHaveLength(8);
    expect(items[entry.intersectingThing.id].rules).toEqual(expect.arrayContaining([rule1, rule2]));
    expect(items[entry.rule1.thing.id].rules).toEqual([rule1]);
    expect(items[entry.rule2.thing.id].rules).toEqual([rule2]);
    for (const thing of entry.things) {
      const expectedRules = thing.rule === 0 ? [rule1, rule2] : [thing.rule === 1 ? rule1 : rule2];
      expect([...items[thing.id].rules].sort()).toEqual(expectedRules.sort());
    }
    expect(items).toEqual(original);
  });

  describe('buildDailyConjuntosGames', () => {
    beforeEach(() => resetRandomness());

    it.each([
      ['2026-10-15', '2026-10-16', 8],
      ['2026-10-16', '2026-10-17', 10],
      ['2026-12-31', '2027-01-01', 8],
    ] as const)('builds from %s to %s with %i board items', (latestDate, date, boardSize) => {
      const { rules, items } = makeFixtures();
      items.outdated = { itemId: 'outdated', name: 'outdated', rules: [1, 2], updatedAt: 99 };
      const history = makeHistory({ latestDate });
      const original = structuredClone({ history, rules, items });
      const result = buildDailyConjuntosGames(1, history, rules, items);
      expect(result.errors).toEqual([]);
      expectBatch(result.entries, [date], history, 'conjuntos');
      const entry = result.entries[date];
      expect(entry.things).toHaveLength(boardSize);
      const examples = [entry.rule1.thing, entry.rule2.thing, entry.intersectingThing];
      const allThings = [...examples, ...entry.things];
      expect(new Set(allThings.map((thing) => thing.id)).size).toBe(boardSize + 3);
      expect(new Set(allThings.map((thing) => thing.name)).size).toBe(boardSize + 3);
      expect(allThings.map((thing) => thing.id)).not.toContain('outdated');
      expect(rules[entry.rule1.id].type).not.toBe(rules[entry.rule2.id].type);
      expect(entry.level).toBe(2);
      expect(entry.rule1.text).toBe(rules[entry.rule1.id].title);
      for (const thing of entry.things) {
        const memberships = items[thing.id].rules;
        expect(memberships.includes(parseDiagramRuleId(entry.rule1.id))).toBe(
          thing.rule === 0 || thing.rule === 1,
        );
        expect(memberships.includes(parseDiagramRuleId(entry.rule2.id))).toBe(
          thing.rule === 0 || thing.rule === 2,
        );
      }
      expect(result.historyUpdate).toEqual({
        latestDate: date,
        latestNumber: 41,
        used: [entry.rule1.id, entry.rule2.id],
        updateType: 'add',
      });
      expect({ history, rules, items }).toEqual(original);
    });

    it('consumes distinct rule pairs across a multi-day batch', () => {
      const { rules, items } = makeFixtures(2);
      const history = makeHistory();
      const result = buildDailyConjuntosGames(2, history, rules, items);
      expect(result.errors).toEqual([]);
      expectBatch(result.entries, ['2026-12-31', '2027-01-01'], history, 'conjuntos');
      expect(new Set(result.historyUpdate.used).size).toBe(4);
      expect([...result.historyUpdate.used].sort()).toEqual(Object.keys(rules).sort());
    });

    it('recycles historical rules when there is no fresh pair', () => {
      const { rules, items } = makeFixtures();
      const result = buildDailyConjuntosGames(1, makeHistory({ used: Object.keys(rules) }), rules, items);
      expect(Object.keys(result.entries)).toHaveLength(1);
      expect(result.errors).toEqual(['Not enough fresh Conjuntos rules. Recycling historical data.']);
      expect(result.historyUpdate.updateType).toBe('add');
    });

    it.each(['same-type', 'no-intersection', 'duplicate-names'] as const)(
      'reports an unsatisfiable rule pair (%s) after bounded attempts',
      (scenario) => {
        const { rules, items } = makeFixtures();
        if (scenario === 'same-type') rules['ddr-2-pt'].type = rules['ddr-1-pt'].type;
        if (scenario === 'no-intersection') {
          Object.values(items).forEach((item, index) => {
            item.rules = index < 15 ? [1] : [2];
          });
        }
        if (scenario === 'duplicate-names')
          Object.values(items).forEach((item) => {
            item.name = 'same';
          });
        const history = makeHistory();
        const result = buildDailyConjuntosGames(1, history, rules, items);
        expect(result.entries).toEqual({});
        expect(result.errors).toEqual(['Could not find a valid combination for entry 1 after 500 attempts.']);
        expectUnchangedHistory(result.historyUpdate, history);
      },
    );

    it.each(['empty', 'outdated', 'too-small'] as const)(
      'rejects unusable rule populations (%s)',
      (scenario) => {
        const { rules, items } = makeFixtures();
        const history = makeHistory();
        if (scenario === 'outdated')
          Object.values(items).forEach((item) => {
            item.updatedAt = 99;
          });
        const population =
          scenario === 'empty'
            ? {}
            : scenario === 'too-small'
              ? Object.fromEntries(Object.entries(items).slice(0, 14))
              : items;
        const result = buildDailyConjuntosGames(1, history, rules, population);
        expect(result.entries).toEqual({});
        expect(result.errors).toEqual(['Critical: No valid Conjuntos rules (>= 15 items) found.']);
        expectUnchangedHistory(result.historyUpdate, history);
      },
    );

    it('does not consume rules for zero games', () => {
      const { rules, items } = makeFixtures();
      const history = makeHistory();
      const result = buildDailyConjuntosGames(0, history, rules, items);
      expect(result.errors).toEqual([]);
      expect(result.entries).toEqual({});
      expectUnchangedHistory(result.historyUpdate, history);
    });
  });

  it('surfaces resource errors instead of reporting indefinite loading', () => {
    queryMocks.useResource.mockImplementation((name: string) => ({
      data: {},
      isSuccess: name !== 'daily-diagram-items',
      isError: name === 'daily-diagram-items',
      error: name === 'daily-diagram-items' ? queryMocks.resourceError : null,
      dataUpdatedAt: 0,
    }));
    queryMocks.useQuery.mockReturnValue({
      isLoading: false,
      isFetching: false,
      isError: false,
      isSuccess: false,
      error: null,
    });
    const history: DailyHistory = {};
    const response = useDailyConjuntosGames(true, 'pt', 1, history);

    expect(queryMocks.useResource).toHaveBeenCalledWith('daily-diagram-items', {
      enabled: true,
    });
    expect(queryMocks.useQuery).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(response.isLoading).toBe(false);
    expect(response.isError).toBe(true);
    expect(response.isSuccess).toBe(false);
    expect(response.errors).toEqual([queryMocks.resourceError.message]);
  });
});
