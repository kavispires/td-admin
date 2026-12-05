import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { describe, expect, it } from 'vitest';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import {
  createAnalyticsEntries,
  getAnalyticsCoverage,
  getAnalyticsCrossReference,
  getAnalyticsDistribution,
  getCountDistribution,
  getDeckOptions,
  getMBTIDimensions,
  getNameInitialDistribution,
  hasAnalyticsValue,
  MISSING_CATEGORY,
  selectAnalyticsDecks,
} from './suspectAnalytics';

const first: SuspectCardData = {
  id: 'us-001',
  name: { pt: 'Álvaro', en: 'Alice' },
  persona: { pt: 'A detetive', en: 'The detective' },
  deck: 'adult',
  gender: 'female',
  race: 'black',
  age: '30-40',
  build: 'average',
  height: 'tall',
  features: ['longHair', 'longHair', 'glasses'],
  gbExclusive: false,
};
const suspects: Dictionary<SuspectCardData> = {
  [first.id]: first,
  'us-002': { ...first, id: 'us-002', deck: 'kid', gender: 'male', age: '0-10', features: ['glasses'] },
  'us-003': { ...first, id: 'us-003', deck: '', gender: '', features: [] },
  'us-004': { ...first, id: 'us-004', deck: 'special', age: '99+', features: ['unknownFeature'] },
};
const extended: Dictionary<SuspectExtendedInfoData> = {
  [first.id]: {
    ...createSuspectExtendedInfo(first.id),
    description: 'A detective',
    tags: ['clever', 'clever', 'kind'],
    zodiacSign: 'aries',
    mbti: 'intj',
  },
  'us-002': { ...createSuspectExtendedInfo('us-002'), description: '  ', mbti: 'ESFP' },
  orphan: createSuspectExtendedInfo('orphan'),
};
const entries = createAnalyticsEntries(suspects, extended);

it('scopes all, individual, multiple, missing and custom decks without synthetic profiles', () => {
  expect(entries).toHaveLength(4);
  expect(selectAnalyticsDecks(entries, [])).toBe(entries);
  expect(selectAnalyticsDecks(entries, ['value:adult']).map(({ core }) => core.id)).toEqual([first.id]);
  expect(selectAnalyticsDecks(entries, ['value:adult', 'value:kid'])).toHaveLength(2);
  expect(selectAnalyticsDecks(entries, [MISSING_CATEGORY])[0].core.id).toBe('us-003');
  expect(selectAnalyticsDecks(entries, ['value:special'])[0].core.id).toBe('us-004');
  expect(selectAnalyticsDecks(entries, ['value:missing-deck'])).toEqual([]);
  expect(getDeckOptions(entries)).toEqual(
    expect.arrayContaining([
      { value: 'value:adult', label: 'Adult (1)' },
      { value: 'value:special', label: 'special (1)' },
      { value: MISSING_CATEGORY, label: 'Missing deck (1)' },
    ]),
  );
});

it('keeps core values authoritative when extended data contains legacy overlapping fields', () => {
  const overlapping = { ...extended[first.id], id: 'wrong', gender: 'male', deck: 'kid' };
  const result = createAnalyticsEntries({ [first.id]: first }, { [first.id]: overlapping });
  expect(selectAnalyticsDecks(result, ['value:adult'])).toHaveLength(1);
  expect(getAnalyticsDistribution(result, 'gender').categories.find(({ count }) => count)).toMatchObject({
    label: 'Female',
    count: 1,
  });
});

describe('coverage', () => {
  it('distinguishes existing blank extended info from an absent entry and counts their missing fields', () => {
    const coverage = getAnalyticsCoverage(entries);
    expect(coverage.find(({ id }) => id === 'extendedInfo')).toMatchObject({
      populated: 2,
      missing: 2,
      percent: 50,
    });
    expect(coverage.find(({ id }) => id === 'description')).toMatchObject({
      populated: 1,
      missing: 3,
      percent: 25,
    });
    expect(coverage.find(({ id }) => id === 'gbExclusive')).toMatchObject({
      populated: 4,
      optional: true,
    });
  });

  it.each([
    [undefined, false],
    [null, false],
    ['', false],
    [' \t ', false],
    [[], false],
    [[' '], false],
    [false, true],
    [0, true],
    [{}, true],
  ])('handles presence of %j as %s', (value, expected) => {
    expect(hasAnalyticsValue(value)).toBe(expected);
  });
});

it('deduplicates memberships, retains missing profiles, and uses the full cohort for percentages', () => {
  const distribution = getAnalyticsDistribution(entries, 'features');
  expect(distribution.categories.find(({ label }) => label === 'Glasses')).toMatchObject({
    count: 2,
    percent: 50,
  });
  expect(distribution.categories.find(({ label }) => label === 'Long Hair')?.count).toBe(1);
  expect(distribution.categories.find(({ key }) => key === MISSING_CATEGORY)?.count).toBe(1);
  expect(getCountDistribution(entries, 'features').categories).toEqual([
    { key: '0', label: '0', count: 1, percent: 25 },
    { key: '1', label: '1', count: 2, percent: 50 },
    { key: '2', label: '2', count: 1, percent: 25 },
  ]);
});

it('counts lowercase zodiac and MBTI values and excludes invalid MBTI from dichotomies', () => {
  expect(
    getAnalyticsDistribution(entries, 'zodiacSign').categories.find(({ label }) => label === 'Aries'),
  ).toMatchObject({ count: 1, percent: 25 });
  expect(
    getAnalyticsDistribution(entries, 'mbti').categories.find(({ label }) => label === 'INTJ')?.count,
  ).toBe(1);
  const dimensions = getMBTIDimensions([
    ...entries,
    { core: first, extended: { ...extended[first.id], mbti: 'EINT' } },
  ]);
  expect(dimensions[0]).toMatchObject({ leftCount: 1, rightCount: 1, total: 2, excluded: 3 });
  expect(dimensions[1]).toMatchObject({ left: 'S', right: 'N', leftCount: 1, rightCount: 1 });
});

it('preserves categorical order, unknown values and distinct keys with identical formatted labels', () => {
  const ages = getAnalyticsDistribution(entries, 'age').categories.map(({ label }) => label);
  expect(ages.indexOf('0-10')).toBeLessThan(ages.indexOf('30-40'));
  expect(ages).toContain('99+');
  const values = createAnalyticsEntries(
    {
      first: { ...first, id: 'first', race: 'custom-value' },
      second: { ...first, id: 'second', race: 'custom value' },
    },
    {},
  );
  expect(getAnalyticsDistribution(values, 'race').categories.filter(({ count }) => count)).toHaveLength(2);
});

it('normalizes accented name initials and keeps missing/non-Latin initials visible', () => {
  const names = [entries[0], { core: { ...first, name: { pt: '', en: '李' } }, extended: undefined }];
  expect(getNameInitialDistribution(names, 'pt').categories).toEqual([
    { key: 'value:a', label: 'A', count: 1, percent: 50 },
    { key: MISSING_CATEGORY, label: 'Missing', count: 1, percent: 50 },
  ]);
  expect(getNameInitialDistribution(names, 'en').categories.map(({ label }) => label)).toContain('李');
});

it('preserves scalar totals with Other and discloses truncated multi-value categories', () => {
  const scalar = getAnalyticsDistribution(entries, 'deck', 1);
  expect(scalar.omitted).toBeGreaterThan(0);
  expect(scalar.categories.reduce((sum, { count }) => sum + count, 0)).toBe(4);
  const lists = getAnalyticsDistribution(entries, 'features', 1);
  expect(lists.omitted).toBe(2);
  expect(lists.categories.find(({ label }) => label === 'Glasses')).toMatchObject({
    count: 2,
    percent: 50,
  });
});

it('counts unique cross-reference profiles and uses untruncated row/column denominators', () => {
  const matrix = getAnalyticsCrossReference(entries, 'features', 'tags', 1);
  const row = matrix.rows.categories.findIndex(({ label }) => label === 'Glasses');
  const column = matrix.columns.categories.findIndex(({ label }) => label === 'clever');
  expect(matrix.cells[row][column]).toEqual({ count: 1, rowPercent: 50, columnPercent: 100 });
  expect(matrix.columns.omitted).toBe(1);
});

it('cross-tabulates scalar Other categories without dropping profile memberships', () => {
  const matrix = getAnalyticsCrossReference(entries, 'age', 'race', 1);
  expect(matrix.cells.flat().reduce((sum, cell) => sum + cell.count, 0)).toBe(4);
});

it('leaves source objects unchanged and reports undefined rates for empty cohorts', () => {
  const before = structuredClone({ suspects, extended });
  getAnalyticsCoverage(entries);
  getAnalyticsCrossReference(entries, 'features', 'tags');
  getNameInitialDistribution(entries, 'pt');
  expect({ suspects, extended }).toEqual(before);
  expect(getAnalyticsCoverage([]).every(({ percent }) => percent === null)).toBe(true);
  expect(getAnalyticsDistribution([], 'gender').categories.every(({ percent }) => percent === null)).toBe(
    true,
  );
  expect(getAnalyticsCrossReference([], 'gender', 'age').cells).toEqual([]);
});
