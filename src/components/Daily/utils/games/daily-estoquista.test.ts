import { describe, expect, it, vi } from 'vitest';
import { expectBatch, makeHistory } from './daily-builders.test-utils';
import { buildDailyEstoquistaGames } from './daily-estoquista';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));

describe('buildDailyEstoquistaGames', () => {
  it('builds consecutive dates across the year with valid stock and one impossible order', () => {
    const history = makeHistory();
    const original = structuredClone(history);
    const entries = buildDailyEstoquistaGames(4, history);
    expectBatch(entries, ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'], history, 'estoquista');
    expect(Object.values(entries).map((entry) => entry.title)).toEqual([
      'Quinta-feira',
      'Sexta-feira',
      'Sábado',
      'Domingo',
    ]);
    for (const entry of Object.values(entries)) {
      expect(entry.language).toBe('pt');
      expect(entry.goods).toHaveLength(16);
      expect(new Set(entry.goods).size).toBe(16);
      expect(entry.orders).toHaveLength(5);
      expect(new Set(entry.orders).size).toBe(5);
      expect(entry.orders.filter((id) => !entry.goods.includes(id))).toHaveLength(1);
      for (const id of [...entry.goods, ...entry.orders]) {
        expect(id).toMatch(/^good-\d+$/);
        expect(Number(id.slice(5))).toBeGreaterThanOrEqual(1);
        expect(Number(id.slice(5))).toBeLessThanOrEqual(256);
      }
    }
    expect(history).toEqual(original);
  });

  it('seeds puzzles by date, independently of numbering and external randomness', () => {
    const first = buildDailyEstoquistaGames(2, makeHistory());
    const second = buildDailyEstoquistaGames(2, makeHistory({ latestNumber: 100 }));
    for (const date of Object.keys(first)) {
      expect(second[date]).toEqual({ ...first[date], number: first[date].number + 60 });
    }
    expect(first['2026-12-31'].goods).not.toEqual(first['2027-01-01'].goods);
    expect(buildDailyEstoquistaGames(2, makeHistory())).toEqual(first);
  });

  it('returns an empty dictionary for an empty batch', () => {
    expect(buildDailyEstoquistaGames(0, makeHistory())).toEqual({});
  });
});
