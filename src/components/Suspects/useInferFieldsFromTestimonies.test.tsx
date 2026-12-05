// @vitest-environment jsdom

import type { TestimonyAnswers } from '@components/Testimonies/hooks/useTestimoniesResource';
import type { TestimonyTraitRelations } from '@components/Testimonies/hooks/useTestimonyCrossReferences';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { SuspectExtendedInfoData, TestimonyCrossReferenceData } from '@types';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import { useInferFieldsFromTestimonies } from './useInferFieldsFromTestimonies';

const mocks = vi.hoisted(() => ({
  resource: vi.fn(),
  message: { warning: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock('@hooks/useTDResource', () => ({
  useTDResource: mocks.resource,
  useTDResourceNonCollection: mocks.resource,
}));
vi.mock('@hooks/useResourceFirestoreData', () => ({ useResourceFirestoreData: vi.fn() }));
vi.mock('antd', () => ({ App: { useApp: () => ({ message: mocks.message }) } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const existing = {
  ...createSuspectExtendedInfo('us-001'),
  mbti: 'INFP',
  zodiacSign: 'leo',
  alignment: 'chaotic-good',
  description: 'Preserve this description',
  tags: ['existing'],
  customMetadata: { preserved: true },
};
type ResourceStatus = { isSuccess: boolean; isLoading: boolean; isError: boolean; error: Error | null };
const ready: ResourceStatus = { isSuccess: true, isLoading: false, isError: false, error: null };

function setup(
  info: Dictionary<TestimonyTraitRelations> = {},
  answers: Dictionary<TestimonyAnswers> = {},
  statuses: { [Source in 'mbti' | 'zodiac' | 'alignment' | 'answers']?: Partial<ResourceStatus> } = {},
) {
  const queries: {
    [Source in 'mbti' | 'zodiac' | 'alignment']: ResourceStatus & {
      data: TestimonyCrossReferenceData[] | Dictionary<TestimonyCrossReferenceData>;
    };
  } & { answers: ResourceStatus & { data: Dictionary<TestimonyAnswers> } } = {
    mbti: { ...ready, data: toCrossReferences(info, 'mbti'), ...statuses.mbti },
    zodiac: { ...ready, data: toCrossReferences(info, 'zodiac'), ...statuses.zodiac },
    alignment: { ...ready, data: toCrossReferences(info, 'alignment'), ...statuses.alignment },
    answers: { ...ready, data: answers, ...statuses.answers },
  };
  mocks.resource.mockImplementation((name: string) => {
    switch (name) {
      case 'suspect-testimony-crossreference-mbti-pt':
        return queries.mbti;
      case 'suspect-testimony-crossreference-zodiac-pt':
        return queries.zodiac;
      case 'suspect-testimony-crossreference-alignment-pt':
        return queries.alignment;
      case 'testimony-answers':
        return queries.answers;
      default:
        throw new Error(`Unexpected resource: ${name}`);
    }
  });
  const update = vi.fn();
  const hook = renderHook(() => useInferFieldsFromTestimonies(update));
  const infer = async (entry: SuspectExtendedInfoData = existing) => {
    await act(async () => {
      await hook.result.current(entry);
    });
  };
  return { ...hook, infer, update, queries };
}

function toCrossReferences(
  info: Dictionary<TestimonyTraitRelations>,
  field: 'mbti' | 'zodiac' | 'alignment',
) {
  const result: Dictionary<TestimonyCrossReferenceData> = {};
  for (const testimony of Object.values(info)) {
    for (const kind of ['related', 'unrelated'] as const) {
      for (const trait of testimony[field]?.[kind] ?? []) {
        result[trait] ??= {
          id: trait,
          name: trait,
          description: '',
          relatedTestimonyIds: [],
          unrelatedTestimonyIds: [],
        };
        const record = result[trait];
        if (kind === 'related') record.relatedTestimonyIds.push(testimony.id);
        else {
          record.unrelatedTestimonyIds ??= [];
          record.unrelatedTestimonyIds.push(testimony.id);
        }
      }
    }
  }
  return Object.values(result);
}

function affirmativeAnswers(...ids: string[]): Dictionary<TestimonyAnswers> {
  return Object.fromEntries(ids.map((id) => [id, { [existing.id]: [4] }]));
}

it.each(['mbti', 'zodiac', 'alignment', 'answers'] as const)(
  'does not stage fallback values while %s is loading',
  async (source) => {
    const { infer, update } = setup({}, {}, { [source]: { isSuccess: false, isLoading: true } });
    await infer();
    expect(update).not.toHaveBeenCalled();
    expect(mocks.message.warning).toHaveBeenCalled();
  },
);

it.each(['mbti', 'zodiac', 'alignment', 'answers'] as const)(
  'reports a failed %s resource without staging changes',
  async (source) => {
    const { infer, update } = setup(
      {},
      {},
      {
        [source]: { isSuccess: false, isError: true, error: new Error('Resource unavailable') },
      },
    );
    await infer();
    expect(update).not.toHaveBeenCalled();
    expect(mocks.message.error).toHaveBeenCalled();
  },
);

it.each([
  { name: 'no answers', values: [] },
  { name: 'insufficient answers', values: [1] },
  { name: 'inconclusive answers', values: [1, 1, -1, -1] },
])('preserves existing fields for $name', async ({ values }) => {
  const info: Dictionary<TestimonyTraitRelations> = {
    q: { id: 'q', mbti: { related: ['E'], unrelated: ['I'] } },
  };
  const { infer, update } = setup(info, { q: { [existing.id]: values } });
  await infer();
  expect(update).not.toHaveBeenCalled();
});

it('preserves unresolved fields while independently updating supported fields in canonical form', async () => {
  const info: Dictionary<TestimonyTraitRelations> = {
    q: {
      id: 'q',
      mbti: { related: ['E'], unrelated: ['I'] },
      zodiac: { related: ['Aries'], unrelated: ['Taurus'] },
    },
  };
  const { infer, update } = setup(info, affirmativeAnswers('q'));
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, zodiacSign: 'aries' });
});

it('preserves a tied MBTI dimension and tied zodiac instead of choosing arbitrary defaults', async () => {
  const info: Dictionary<TestimonyTraitRelations> = {
    q: {
      id: 'q',
      mbti: { related: ['E', 'I', 'S', 'T', 'J'], unrelated: [] },
      zodiac: { related: ['Aries', 'Taurus'], unrelated: [] },
      alignment: { related: ['lawful-good'], unrelated: [] },
    },
  };
  const { infer, update } = setup(info, affirmativeAnswers('q'));
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, alignment: 'lawful-good' });
});

it('does not pick a zodiac sign supported only by negative evidence', async () => {
  const { infer, update } = setup(
    { q: { id: 'q', zodiac: { related: ['Aries'], unrelated: [] } } },
    { q: { [existing.id]: [-4] } },
  );
  await infer();
  expect(update).not.toHaveBeenCalled();
});

it('does not create a blank extended record when no fields can be inferred', async () => {
  const { infer, update } = setup();
  await infer(createSuspectExtendedInfo(existing.id));
  expect(update).not.toHaveBeenCalled();
});

it.each([
  {
    name: 'balanced opposing traits',
    related: ['lawful-good', 'chaotic-evil'] as const,
    expected: 'true-neutral',
  },
  { name: 'explicit neutral traits', related: ['neutral-neutral'] as const, expected: 'true-neutral' },
  { name: 'lawful and good evidence', related: ['lawful-good'] as const, expected: 'lawful-good' },
  { name: 'chaotic and evil evidence', related: ['chaotic-evil'] as const, expected: 'chaotic-evil' },
])('infers $name from schema-valid alignment mappings', async ({ related, expected }) => {
  const { infer, update } = setup(
    { q: { id: 'q', alignment: { related: [...related], unrelated: [] } } },
    affirmativeAnswers('q'),
  );
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, alignment: expected });
});

it.each([
  { majority: 'lawful-good', minority: 'chaotic-evil', count: 3, expected: 'lawful-good' },
  { majority: 'chaotic-evil', minority: 'lawful-good', count: 3, expected: 'chaotic-evil' },
  { majority: 'lawful-good', minority: 'chaotic-evil', count: 2, expected: 'true-neutral' },
  { majority: 'chaotic-evil', minority: 'lawful-good', count: 2, expected: 'true-neutral' },
] as const)(
  'uses symmetric neutral boundaries for $majority ($count:1)',
  async ({ majority, minority, count, expected }) => {
    const info: Dictionary<TestimonyTraitRelations> = Object.fromEntries(
      [...Array.from({ length: count }, () => majority), minority].map((alignment, index) => [
        `q-${index}`,
        { id: `q-${index}`, alignment: { related: [alignment], unrelated: [] } },
      ]),
    );
    const { infer, update } = setup(info, affirmativeAnswers(...Object.keys(info)));
    await infer();
    expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, alignment: expected });
  },
);

it('interprets negative directional alignment evidence without defaulting to Lawful-Good', async () => {
  const { infer, update } = setup(
    { q: { id: 'q', alignment: { related: ['lawful-good'], unrelated: [] } } },
    { q: { [existing.id]: [-4] } },
  );
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, alignment: 'chaotic-evil' });
});

it('accepts individual-axis resource values expected by the previous scorer', async () => {
  const { infer, update } = setup(
    { q: { id: 'q', alignment: { related: ['lawful', 'good'], unrelated: [] } } },
    affirmativeAnswers('q'),
  );
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, alignment: 'lawful-good' });
});

it('retains the +3 positive scoring weight and preserves unrelated fields', async () => {
  const info: Dictionary<TestimonyTraitRelations> = {
    positive: {
      id: 'positive',
      mbti: { related: ['I', 'N', 'T', 'J'], unrelated: ['E', 'S', 'F', 'P'] },
      zodiac: { related: ['Aries'], unrelated: [] },
    },
    negative1: { id: 'negative1', zodiac: { related: ['Aries'], unrelated: [] } },
    negative2: { id: 'negative2', zodiac: { related: ['Aries'], unrelated: [] } },
  };
  const answers = {
    ...affirmativeAnswers('positive'),
    negative1: { [existing.id]: [-4] },
    negative2: { [existing.id]: [-4] },
  };
  const { infer, update } = setup(info, answers);
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, {
    ...existing,
    mbti: 'INTJ',
    zodiacSign: 'aries',
  });
});

it('can infer after loading finishes and avoids staging unchanged results', async () => {
  const { infer, update, queries, rerender } = setup(
    { q: { id: 'q', mbti: { related: ['I', 'N', 'F', 'P'], unrelated: [] } } },
    affirmativeAnswers('q'),
    { answers: { isSuccess: false, isLoading: true } },
  );
  await infer();
  expect(update).not.toHaveBeenCalled();
  Object.assign(queries.answers, ready);
  rerender();
  await infer();
  expect(update).not.toHaveBeenCalled();
  expect(mocks.message.info).toHaveBeenCalled();
});

it('uses record IDs across published arrays/dictionaries, optional unrelated lists, and duplicate mappings', async () => {
  const { infer, update, queries, rerender } = setup({}, affirmativeAnswers('q'));
  queries.mbti.data = ['E', 'I', 'S', 'T', 'J'].map((id) => ({
    id,
    name: id,
    description: '',
    relatedTestimonyIds: id === 'E' ? ['q', 'q', 'q'] : ['q'],
  }));
  queries.zodiac.data = {
    arbitraryKey: { id: 'Aries', name: 'Aries', description: '', relatedTestimonyIds: ['q'] },
  };
  queries.alignment.data = [{ id: 'neutral', name: 'Neutral', description: '', relatedTestimonyIds: ['q'] }];
  rerender();
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, {
    ...existing,
    zodiacSign: 'aries',
  });
});

it('preserves alignment when only bookkeeping neutral testimonies have answers', async () => {
  const { infer, update } = setup(
    { q: { id: 'q', alignment: { related: ['neutral'], unrelated: [] } } },
    affirmativeAnswers('q'),
  );
  await infer();
  expect(update).not.toHaveBeenCalled();
});

it('does not let bookkeeping neutral testimonies dilute directional alignment evidence', async () => {
  const info: Dictionary<TestimonyTraitRelations> = {
    direction: { id: 'direction', alignment: { related: ['lawful', 'good'], unrelated: [] } },
    reviewed1: { id: 'reviewed1', alignment: { related: ['neutral'], unrelated: [] } },
    reviewed2: { id: 'reviewed2', alignment: { related: ['neutral'], unrelated: [] } },
    reviewed3: { id: 'reviewed3', alignment: { related: ['neutral'], unrelated: [] } },
  };
  const { infer, update } = setup(info, affirmativeAnswers(...Object.keys(info)));
  await infer();
  expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, alignment: 'lawful-good' });
});

it.each([
  { answer: -4, expected: 'aries' },
  { answer: 4, expected: existing.zodiacSign },
])('scores an unrelated testimony answer of $answer correctly', async ({ answer, expected }) => {
  const { infer, update } = setup(
    { q: { id: 'q', zodiac: { related: [], unrelated: ['Aries'] } } },
    { q: { [existing.id]: [answer] } },
  );
  await infer();
  if (expected === existing.zodiacSign) {
    expect(update).not.toHaveBeenCalled();
  } else {
    expect(update).toHaveBeenCalledExactlyOnceWith(existing.id, { ...existing, zodiacSign: expected });
  }
});
