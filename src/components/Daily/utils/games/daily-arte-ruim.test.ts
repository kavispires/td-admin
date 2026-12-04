import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDailyArteRuimGames } from './daily-arte-ruim';
import {
  expectBatch,
  expectUnchangedHistory,
  makeDrawing,
  makeDrawingsQuery,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@components/ArteRuim/hooks/useArteRuimDrawings', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyArteRuimGames', () => {
  it('uses only fresh cards with enough drawings and preserves drawing payload alignment', () => {
    const history = makeHistory({ used: ['old'] });
    const query = makeDrawingsQuery({
      old: makeDrawing('old'),
      a: makeDrawing('a'),
      b: makeDrawing('b', 4),
      incomplete: makeDrawing('incomplete', 2),
    });
    const original = structuredClone({ history, query });
    const result = buildDailyArteRuimGames(2, history, query, 'en');
    expect(result.errors).toEqual([]);
    expectBatch(result.entries, ['2026-12-31', '2027-01-01'], history, 'arte-ruim');
    for (const entry of Object.values(result.entries)) {
      const source = query.drawings[entry.cardId];
      expect(['a', 'b']).toContain(entry.cardId);
      expect(entry.language).toBe('en');
      expect(entry.text).toBe(source.text);
      expect(entry.drawings).toEqual(source.drawings.map((drawing) => drawing.drawing));
      expect(entry.dataIds).toEqual(source.drawings.map((drawing) => drawing.id));
    }
    expect(result.historyUpdate).toEqual({
      latestDate: '2027-01-01',
      latestNumber: 42,
      used: Object.values(result.entries).map((entry) => entry.cardId),
      updateType: 'add',
    });
    expect({ history, query }).toEqual(original);
  });

  it('selects fresh cards before cycling historical cards in least-recently-used order', () => {
    const history = makeHistory({ latestDate: '2026-10-11', used: ['oldest', 'recent'] });
    const query = makeDrawingsQuery(
      Object.fromEntries(['recent', 'fresh', 'oldest'].map((id) => [id, makeDrawing(id)])),
    );
    const result = buildDailyArteRuimGames(5, history, query, 'pt');
    expect(Object.values(result.entries).map((entry) => entry.cardId)).toEqual([
      'fresh',
      'oldest',
      'recent',
      'oldest',
      'recent',
    ]);
    expect(result.errors).toEqual(['Not enough fresh Arte Ruim drawings. Recycling historical data.']);
    expect(result.historyUpdate.updateType).toBe('add');
  });

  it('cycles a single fresh card when no historical fallback exists', () => {
    const result = buildDailyArteRuimGames(
      3,
      makeHistory(),
      makeDrawingsQuery({ a: makeDrawing('a') }),
      'pt',
    );
    expect(Object.values(result.entries).map((entry) => entry.cardId)).toEqual(['a', 'a', 'a']);
    expect(result.errors).toHaveLength(1);
  });

  it.each([0, 2])('reports unusable resources without advancing history (%i drawings)', (count) => {
    const history = makeHistory();
    const drawings: Parameters<typeof makeDrawingsQuery>[0] = count ? { a: makeDrawing('a', count) } : {};
    const result = buildDailyArteRuimGames(1, history, makeDrawingsQuery(drawings), 'pt');
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['Critical: No valid Arte Ruim drawings found in the database.']);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('does not consume cards for an empty batch', () => {
    const history = makeHistory();
    const result = buildDailyArteRuimGames(0, history, makeDrawingsQuery({ a: makeDrawing('a') }), 'pt');
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
