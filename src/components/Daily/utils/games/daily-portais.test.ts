import { SEPARATOR } from '@utils/constants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyPortaisGames } from './daily-portais';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const codes = ['ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQR', 'STU', 'VWX', 'YZA'];
const sets: Parameters<typeof buildDailyPortaisGames>[2] = Object.fromEntries(
  ['a', 'b', 'c'].map((id) => [
    id,
    {
      id,
      passcode: ['', 'TOO-LONG-PASSCODE', ...codes],
      imageCardsIds: Array.from({ length: 4 }, (_, index) => `${id}-${index}`),
    },
  ]),
);
const words: Dictionary<string[]> = Object.fromEntries(
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((letter, index) => {
    const word = ['x', 'x', 'x'];
    word[index % 3] = letter;
    return [letter, [word.join('')]];
  }),
);

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyPortaisGames', () => {
  it.each([
    ['Axy', 2],
    ['xAy', 0],
    ['xyA', 1],
  ] as const)('charges the correct rotation cost for %s (%i moves)', (word, goal) => {
    const fixedSets = Object.fromEntries(
      Object.entries(sets).map(([id, set]) => [id, { ...set, passcode: ['a'] }]),
    );
    const result = buildDailyPortaisGames(1, makeHistory(), fixedSets, { a: [word] });
    expect(result.errors).toEqual([]);
    const entry = result.entries['2026-12-31'];
    expect(entry.corridors.map((corridor) => corridor.goal)).toEqual([goal, goal, goal]);
    expect(entry.goal).toBe(goal * 3);
  });

  it('builds three distinct reversed corridors with fresh passcodes and independently correct goals', () => {
    const history = makeHistory({ used: ['ABC'] });
    const original = structuredClone({ history, sets, words });
    const result = buildDailyPortaisGames(2, history, sets, words);
    expect(result.errors).toEqual([]);
    expectBatch(result.entries, ['2026-12-31', '2027-01-01'], history, 'portais');
    expect(new Set(result.historyUpdate.used).size).toBe(6);
    expect(result.historyUpdate.used).not.toContain('ABC');
    for (const entry of Object.values(result.entries)) {
      const setIds = entry.setId.split(SEPARATOR).reverse();
      expect(new Set(setIds).size).toBe(3);
      expect(entry.corridors.map((corridor) => corridor.imagesIds.length)).toEqual([3, 2, 1]);
      entry.corridors.forEach((corridor, index) => {
        expect(codes).toContain(corridor.passcode);
        expect(corridor.imagesIds.every((id) => sets[setIds[index]].imageCardsIds.includes(id))).toBe(true);
        expect(new Set(corridor.imagesIds).size).toBe(corridor.imagesIds.length);
        expect(corridor.words).toHaveLength(corridor.passcode.length);
        const moves = corridor.words.reduce((total, word, letterIndex) => {
          expect(word).toHaveLength(3);
          const position = word.toUpperCase().indexOf(corridor.passcode[letterIndex]);
          expect(position).toBeGreaterThanOrEqual(0);
          return total + [2, 0, 1][position];
        }, 0);
        expect(corridor.goal).toBe(moves);
      });
      expect(entry.goal).toBe(entry.corridors.reduce((total, corridor) => total + corridor.goal, 0));
    }
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2027-01-01',
      latestNumber: 42,
      updateType: 'add',
    });
    expect({ history, sets, words }).toEqual(original);
  });

  it('uses centered-letter fallbacks and recycles passcodes when all are historical', () => {
    const result = buildDailyPortaisGames(1, makeHistory({ used: codes }), sets, {});
    expect(result.errors).toEqual([]);
    const entry = result.entries['2026-12-31'];
    expect(entry.goal).toBe(0);
    for (const corridor of entry.corridors) {
      expect(corridor.words).toEqual(corridor.passcode.split('').map((letter) => ` ${letter} `));
    }
  });

  it('reports insufficient distinct sets for each failed day', () => {
    const result = buildDailyPortaisGames(2, makeHistory(), { a: sets.a, b: sets.b }, words);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([
      'Day 2026-12-31: Critical: Not enough valid passcode sets in the database to build a game.',
      'Day 2027-01-01: Critical: Not enough valid passcode sets in the database to build a game.',
    ]);
  });

  it('reports invalid passcodes and invalid letter words explicitly', () => {
    const invalidSets = Object.fromEntries(
      Object.entries(sets).map(([id, set]) => [id, { ...set, passcode: [''] }]),
    );
    const invalidCodes = buildDailyPortaisGames(1, makeHistory(), invalidSets, words);
    expect(invalidCodes.entries).toEqual({});
    expect(invalidCodes.errors).toEqual([expect.stringContaining('has no valid passcodes')]);
    const fixedSets = Object.fromEntries(
      Object.entries(sets).map(([id, set]) => [id, { ...set, passcode: ['ABC'] }]),
    );
    const invalidWords = buildDailyPortaisGames(1, makeHistory(), fixedSets, { A: ['ZZZ'] });
    expect(invalidWords.entries).toEqual({});
    expect(invalidWords.errors).toEqual([expect.stringContaining("Target letter 'A' not found")]);
  });

  it('does not consume passcodes for zero games', () => {
    const history = makeHistory();
    const result = buildDailyPortaisGames(0, history, sets, words);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
