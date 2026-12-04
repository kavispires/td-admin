import type { ArteRuimCardData } from '@types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeDrawing,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyPicacoGames } from './daily-picaco';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('@components/ArteRuim/hooks/useArteRuimDrawings', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const cards: Dictionary<ArteRuimCardData> = Object.fromEntries(
  Array.from({ length: 45 }, (_, index) => {
    const id = `card-${index}`;
    return [id, { id, text: id, level: index % 5 }];
  }),
);

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyPicacoGames', () => {
  it('chooses 20 underdrawn cards per day, excluding both saved and current Arte Ruim usage', () => {
    const history = makeHistory({ used: ['card-2', 'card-3'] });
    const arteHistory = makeHistory({ used: ['card-0'] });
    const drawings = { 'card-4': makeDrawing('card-4'), 'card-5': makeDrawing('card-5', 2) };
    const recent = ['card-1'];
    const original = structuredClone({ history, arteHistory, drawings, recent, cards });
    const result = buildDailyPicacoGames(2, history, arteHistory, cards, recent, drawings);
    expectBatch(result.entries, ['2026-12-31', '2027-01-01'], history, 'picaco');
    expect(result.errors).toEqual([]);
    const selected = Object.values(result.entries).flatMap((entry) => entry.cards);
    expect(selected).toHaveLength(40);
    expect(new Set(selected.map((card) => card.id)).size).toBe(40);
    for (const card of selected) {
      expect(['card-0', 'card-1', 'card-4']).not.toContain(card.id);
      expect(card).toEqual(cards[card.id]);
    }
    expect(result.entries['2026-12-31'].cards.map((card) => card.id)).not.toContain('card-2');
    expect(result.historyUpdate).toEqual({
      latestDate: '2027-01-01',
      latestNumber: 42,
      used: [],
      updateType: 'add',
    });
    expect({ history, arteHistory, drawings, recent, cards }).toEqual(original);
  });

  it('uses fresh cards before historical LRU cards and warns only once when repeating', () => {
    const smallCards = { a: { id: 'a', text: 'a', level: 1 }, b: { id: 'b', text: 'b', level: 1 } };
    const result = buildDailyPicacoGames(2, makeHistory({ used: ['a'] }), makeHistory(), smallCards, [], {});
    expect(result.entries['2026-12-31'].cards.slice(0, 2).map((card) => card.id)).toEqual(['b', 'a']);
    expect(Object.values(result.entries).every((entry) => entry.cards.length === 20)).toBe(true);
    expect(result.errors).toEqual([
      'Batch size exceeds available unique cards. Repeating cards within batch.',
    ]);
  });

  it('global fallback still excludes all Arte Ruim reservations', () => {
    const drawings = Object.fromEntries(Object.keys(cards).map((id) => [id, makeDrawing(id)]));
    const result = buildDailyPicacoGames(
      1,
      makeHistory(),
      makeHistory({ used: ['card-0'] }),
      cards,
      ['card-1'],
      drawings,
    );
    const selected = result.entries['2026-12-31'].cards.map((card) => card.id);
    expect(selected).not.toContain('card-0');
    expect(selected).not.toContain('card-1');
    expect(new Set(selected).size).toBe(20);
    expect(result.errors).toEqual(['No cards need drawings. Falling back to global pool.']);
  });

  it.each(['empty', 'reserved'] as const)('reports complete data exhaustion (%s)', (scenario) => {
    const history = makeHistory();
    const result = buildDailyPicacoGames(
      1,
      history,
      makeHistory({ used: Object.keys(cards) }),
      scenario === 'empty' ? {} : cards,
      [],
      {},
    );
    expect(result.entries).toEqual({});
    expect(result.errors.some((error) => error.startsWith('Critical:'))).toBe(true);
    expectUnchangedHistory(result.historyUpdate, history);
  });

  it('does not advance dates for an empty batch', () => {
    const history = makeHistory();
    const result = buildDailyPicacoGames(0, history, makeHistory(), cards, [], {});
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
