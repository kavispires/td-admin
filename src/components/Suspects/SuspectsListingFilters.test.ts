import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { expect, it } from 'vitest';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import { applySuspectFilters, parseSuspectFilters, type SuspectFilters } from './SuspectsListingFilters';

it('round-trips complete and unfinished rules, match mode, and Unicode text', () => {
  const filters: SuspectFilters = {
    match: 'any',
    rules: [
      { id: 'existing', field: 'name.pt', operator: 'contains', value: 'João & Ana + ?' },
      { id: 'draft', operator: 'missing', value: '' },
      { id: 'empty-value', field: 'animal', operator: 'equals', value: '' },
    ],
  };
  expect(parseSuspectFilters(JSON.stringify(filters))).toEqual(filters);
  expect(parseSuspectFilters(null)).toEqual({ match: 'all', rules: [] });
});

it.each([
  '',
  '{',
  'null',
  '[]',
  '{"match":"other","rules":[]}',
  '{"match":"all","rules":[null]}',
  '{"match":"all","rules":[{"id":"x","field":"unknown","operator":"missing","value":""}]}',
  '{"match":"all","rules":[{"id":"x","field":"animal","operator":"bad","value":""}]}',
  '{"match":"all","rules":[{"id":"x","field":"extendedInfo","operator":"contains","value":"x"}]}',
  '{"match":"all","rules":[{"id":"x","operator":"missing","value":3}]}',
  '{"match":"all","rules":[{"id":"x","operator":"missing","value":""},{"id":"x","operator":"missing","value":""}]}',
])('rejects invalid URL filter data (%s)', (raw) => {
  expect(() => parseSuspectFilters(raw)).toThrow();
});

const first: SuspectCardData = {
  id: 'us-001',
  name: { pt: 'Alice', en: 'Alice' },
  persona: { pt: 'A detetive', en: 'The detective' },
  deck: 'adult',
  gender: 'female',
  race: 'black',
  age: '30-40',
  build: 'average',
  height: 'tall',
  features: ['longHair'],
  gbExclusive: true,
};
const suspects: SuspectCardData[] = [
  first,
  {
    ...first,
    id: 'us-002',
    name: { pt: 'Beto', en: 'Bob' },
    gender: 'male',
    features: ['glasses'],
    gbExclusive: false,
  },
  { ...first, id: 'us-003', name: { pt: 'Carol', en: 'Carol' }, features: [], gbExclusive: undefined },
];
const extendedInfo: Dictionary<SuspectExtendedInfoData> = {
  'us-001': {
    ...createSuspectExtendedInfo('us-001'),
    description: 'A calm detective',
    prompt: 'A detective in a coat',
    occupation: 'Astrônoma',
    tags: ['clever', 'observant'],
  },
  'us-003': { ...createSuspectExtendedInfo('us-003'), description: ' \t ', prompt: 'Night portrait' },
};

function rule(
  field: SuspectFilters['rules'][number]['field'],
  operator: SuspectFilters['rules'][number]['operator'],
  value = '',
): SuspectFilters['rules'][number] {
  return { id: 'rule', field, operator, value };
}

it.each([
  {
    name: 'absent and whitespace-only descriptions',
    rule: rule('description', 'missing'),
    ids: ['us-002', 'us-003'],
  },
  { name: 'populated descriptions', rule: rule('description', 'present'), ids: ['us-001'] },
  {
    name: 'missing extended objects rather than existing blank objects',
    rule: rule('extendedInfo', 'missing'),
    ids: ['us-002'],
  },
  { name: 'existing extended objects', rule: rule('extendedInfo', 'present'), ids: ['us-001', 'us-003'] },
  { name: 'empty or absent lists', rule: rule('tags', 'missing'), ids: ['us-002', 'us-003'] },
  {
    name: 'case-insensitive choice values',
    rule: rule('gender', 'equals', ' FEMALE '),
    ids: ['us-001', 'us-003'],
  },
  { name: 'negative choice values', rule: rule('gender', 'notEquals', 'female'), ids: ['us-002'] },
  { name: 'accent-insensitive text', rule: rule('occupation', 'contains', 'ASTRONOMA'), ids: ['us-001'] },
  { name: 'whole list items', rule: rule('features', 'contains', 'GLASSES'), ids: ['us-002'] },
  { name: 'no partial list-item matches', rule: rule('tags', 'contains', 'clev'), ids: [] },
  {
    name: 'negative list matches including absent lists',
    rule: rule('tags', 'notContains', 'observant'),
    ids: ['us-002', 'us-003'],
  },
  { name: 'false as a value', rule: rule('gbExclusive', 'equals', 'false'), ids: ['us-002'] },
  { name: 'false as present', rule: rule('gbExclusive', 'present'), ids: ['us-001', 'us-002'] },
  { name: 'an absent boolean', rule: rule('gbExclusive', 'missing'), ids: ['us-003'] },
])('filters $name', ({ rule, ids }) => {
  const result = applySuspectFilters(suspects, extendedInfo, { match: 'all', rules: [rule] });
  expect(result.entries.map(({ id }) => id)).toEqual(ids);
  expect(result.activeCount).toBe(1);
});

it('combines core and extended rules using all or any while preserving order and source data', () => {
  const originalSuspects = structuredClone(suspects);
  const originalExtended = structuredClone(extendedInfo);
  const rules = [rule('description', 'missing'), rule('prompt', 'present')];
  expect(
    applySuspectFilters(suspects, extendedInfo, { match: 'all', rules }).entries.map(({ id }) => id),
  ).toEqual(['us-003']);
  expect(applySuspectFilters(suspects, extendedInfo, { match: 'any', rules }).entries).toEqual(suspects);
  expect(
    applySuspectFilters(suspects, extendedInfo, {
      match: 'all',
      rules: [rule('gender', 'equals', 'male'), rule('extendedInfo', 'missing')],
    }).entries.map(({ id }) => id),
  ).toEqual(['us-002']);
  expect(suspects).toEqual(originalSuspects);
  expect(extendedInfo).toEqual(originalExtended);
});

it.each(['all', 'any'] as const)('ignores incomplete rules with %s matching', (match) => {
  const incomplete = [rule(undefined, 'missing'), rule('description', 'contains', '  ')];
  expect(applySuspectFilters(suspects, extendedInfo, { match, rules: incomplete })).toEqual({
    entries: suspects,
    activeCount: 0,
  });
  const result = applySuspectFilters(suspects, extendedInfo, {
    match,
    rules: [...incomplete, rule('name.en', 'equals', 'bob')],
  });
  expect(result.entries.map(({ id }) => id)).toEqual(['us-002']);
  expect(result.activeCount).toBe(1);
});
