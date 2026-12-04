import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { expectBatch, makeHistory, resetRandomness } from './daily-builders.test-utils';
import { buildDailyConexoesGames } from './daily-conexoes';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useImagesDecks', () => ({}));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyConexoesGames', () => {
  it('builds 60 distinct, correctly padded images from the supplied decks for each day', () => {
    const history = makeHistory();
    const decks = { 'td-a': 9, 'td-b': 80 };
    const original = structuredClone({ history, decks });
    const entries = buildDailyConexoesGames(3, history, decks);
    expectBatch(entries, ['2026-12-31', '2027-01-01', '2027-01-02'], history, 'conexoes');
    for (const entry of Object.values(entries)) {
      expect(entry.imageIds).toHaveLength(60);
      expect(new Set(entry.imageIds).size).toBe(60);
      for (const id of entry.imageIds) {
        const match = /^(td-[ab])-(\d{2})$/.exec(id);
        expect(match).not.toBeNull();
        if (!match) throw new Error(`Unexpected image ID: ${id}`);
        const deck = match[1];
        expect(Number(match[2])).toBeGreaterThanOrEqual(1);
        expect(Number(match[2])).toBeLessThanOrEqual(deck === 'td-a' ? 9 : 80);
      }
      expect(entry.imageIds.some((id) => id.startsWith('td-a-0'))).toBe(true);
    }
    expect({ history, decks }).toEqual(original);
  });

  it('handles an exactly sufficient single deck without duplicate images', () => {
    const entry = buildDailyConexoesGames(1, makeHistory(), { 'td-only': 60 })['2026-12-31'];
    expect([...entry.imageIds].sort()).toEqual(
      Array.from({ length: 60 }, (_, index) => `td-only-${String(index + 1).padStart(2, '0')}`),
    );
  });

  it('does not access empty decks when no games are requested', () => {
    expect(buildDailyConexoesGames(0, makeHistory(), {})).toEqual({});
  });
});
