import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyPalavreadoGames } from './daily-palavreado';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const wordPool = (size: number): string[] =>
  size === 0
    ? ['']
    : wordPool(size - 1).flatMap((prefix) => ['a', 'b', 'c'].map((letter) => prefix + letter));
const four = wordPool(4);
const five = wordPool(5);

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyPalavreadoGames', () => {
  it('builds dictionary-backed weekday/weekend grids with fixed diagonals and conserved letters', () => {
    const history = makeHistory({ latestDate: '2026-10-15', used: ['aaaa', 'aaaaa'] });
    const original = structuredClone({ history, four, five });
    const result = buildDailyPalavreadoGames(4, history, four, five);
    expect(result.errors).toEqual([]);
    expectBatch(
      result.entries,
      ['2026-10-16', '2026-10-17', '2026-10-18', '2026-10-19'],
      history,
      'palavreado',
    );
    const previousWords = [...history.used];
    for (const entry of Object.values(result.entries)) {
      const size = entry.id === '2026-10-17' || entry.id === '2026-10-18' ? 5 : 4;
      const dictionary = size === 5 ? five : four;
      expect(dictionary).toContain(entry.keyword);
      expect(previousWords).not.toContain(entry.keyword);
      expect(entry.words).toHaveLength(size);
      expect(new Set(entry.words).size).toBe(size);
      expect(entry.words).not.toContain(entry.keyword);
      entry.words.forEach((word, row) => {
        expect(dictionary).toContain(word);
        expect(word[row]).toBe(entry.keyword[row]);
        expect(entry.letters[row * size + row]).toBe(word[row]);
      });
      expect(entry.letters).toHaveLength(size * size);
      expect([...entry.letters].sort()).toEqual(entry.words.join('').split('').sort());
      const movable = entry.letters.filter((_, index) => index % (size + 1) !== 0);
      const feasibleBonus = dictionary
        .filter((word) => !entry.words.includes(word))
        .filter((word) =>
          entry.keyword.split('').some((letter, row) => {
            if (word[row] !== letter) return false;
            const pool = [...movable];
            return word.split('').every((char, col) => {
              if (col === row) return true;
              const index = pool.indexOf(char);
              if (index < 0) return false;
              pool.splice(index, 1);
              return true;
            });
          }),
        );
      if (!entry.scoringWords) throw new Error('Missing scoring words');
      expect([...entry.scoringWords].sort()).toEqual(feasibleBonus.sort());
      previousWords.push(entry.keyword, ...entry.words);
    }
    expect(result.historyUpdate).toEqual({
      latestDate: '2026-10-19',
      latestNumber: 44,
      used: Object.values(result.entries).map((entry) => entry.keyword),
      updateType: 'add',
    });
    expect({ history, four, five }).toEqual(original);
  });

  it('prefers novo on the configured New Year date when matching rows exist', () => {
    const dictionary = [...four, 'novo', 'nabc', 'aobc', 'abvc', 'abco'];
    const result = buildDailyPalavreadoGames(1, makeHistory({ latestDate: '2025-12-31' }), dictionary, five);
    expect(result.errors).toEqual([]);
    expect(result.entries['2026-01-01'].keyword).toBe('novo');
  });

  it('recycles historical keywords when the fresh dictionary is exhausted', () => {
    const result = buildDailyPalavreadoGames(1, makeHistory({ used: [...four] }), four, five);
    expect(result.errors).toEqual([]);
    expect(four).toContain(result.entries['2026-12-31'].keyword);
  });

  it.each(['four', 'five'] as const)(
    'reports an empty %s-letter dictionary before changing history',
    (missing) => {
      const history = makeHistory();
      const result = buildDailyPalavreadoGames(
        1,
        history,
        missing === 'four' ? [] : four,
        missing === 'five' ? [] : five,
      );
      expect(result.entries).toEqual({});
      expect(result.errors).toEqual(['Critical: Required word dictionaries are empty.']);
      expectUnchangedHistory(result.historyUpdate, history);
    },
  );

  it('reports an unsatisfiable grid explicitly', () => {
    const result = buildDailyPalavreadoGames(1, makeHistory(), ['aaaa'], ['aaaaa']);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual(['Failed to generate a valid game grid with the available dictionary.']);
  });

  it('does not consume words for zero games', () => {
    const history = makeHistory();
    const result = buildDailyPalavreadoGames(0, history, four, five);
    expect(result.errors).toEqual([]);
    expect(result.entries).toEqual({});
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
