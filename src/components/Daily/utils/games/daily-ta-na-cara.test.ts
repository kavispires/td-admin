import { SEPARATOR } from '@utils/constants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  makeHistory,
  makeSuspect,
  makeTestimony,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyTaNaCaraGames } from './daily-ta-na-cara';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('@components/Testimonies/hooks/useTestimoniesResource', () => ({}));
vi.mock('@components/Common/VirtualizationWrapper', () => ({}));
vi.mock('@components/Images/ImageCard', () => ({}));
vi.mock('@hooks/useQueryParams', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const suspects = Object.fromEntries(
  Array.from({ length: 32 }, (_, index) => {
    const id = `us-${index}`;
    return [id, makeSuspect(id)];
  }),
);
const allSuspects = Object.keys(suspects).map((id) => id.replace('us-', 'us-gb-'));
const testimonies = Object.fromEntries(
  Array.from({ length: 30 }, (_, index) => {
    const id = `q${index}`;
    return [id, { ...makeTestimony(id), nsfw: index === 0 }];
  }),
);
const counts: Parameters<typeof buildDailyTaNaCaraGames>[4] = Object.keys(testimonies).map(
  (testimonyId, index) => ({
    testimonyId,
    totalAnswers: index,
    counts: {
      0: ['us-0'],
      1: ['us-3'],
      2: ['us-1'],
      3: ['us-2'],
      4: ['us-4'],
      5: ['us-5'],
      '5+': ['us-6'],
      '32+': ['us-7'],
    },
  }),
);

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyTaNaCaraGames', () => {
  it('builds localized questions, bucket-prioritized image IDs and seven valid extra suspects', () => {
    const history = makeHistory();
    const original = structuredClone({ history, suspects, allSuspects, testimonies, counts });
    const result = buildDailyTaNaCaraGames(2, history, allSuspects, testimonies, counts, suspects);
    expect(result.errors).toEqual([]);
    expectBatch(result.entries, ['2026-12-31', '2027-01-01'], history, 'ta-na-cara');
    expect(result.entries['2026-12-31'].testimonies.map((entry) => entry.testimonyId)).toEqual(
      counts.slice(0, 15).map((entry) => entry.testimonyId),
    );
    expect(result.entries['2027-01-01'].testimonies.map((entry) => entry.testimonyId)).toEqual(
      counts.slice(15).map((entry) => entry.testimonyId),
    );
    for (const entry of Object.values(result.entries)) {
      expect(entry.testimonies).toHaveLength(15);
      expect(entry.suspectsIds).toHaveLength(7);
      expect(new Set(entry.suspectsIds).size).toBe(7);
      const involved = new Set(entry.testimonies.flatMap((question) => question.suspectsIds ?? []));
      for (const question of entry.testimonies) {
        expect(question.question).toBe(`Quem aqui gosta de ${question.testimonyId}?`);
        expect(question.nsfw).toBe(question.testimonyId === 'q0');
        expect(question.suspectsIds).toHaveLength(7);
        const ids = question.suspectsIds ?? [];
        expect(ids[0]).toBe('us-gb-0');
        expect(ids.slice(1, 3).sort()).toEqual(['us-gb-1', 'us-gb-2']);
        expect(ids.slice(3, 5).sort()).toEqual(['us-gb-3', 'us-gb-4']);
        expect(ids.slice(5)).toEqual(['us-gb-5', 'us-gb-6']);
      }
      for (const id of entry.suspectsIds) {
        expect(involved.has(id)).toBe(false);
        expect(id).not.toBe('us-gb-7');
      }
      for (const id of [...involved, ...entry.suspectsIds]) {
        expect(entry.names[id]).toBe(suspects[id.replace('us-gb-', 'us-')].name.pt);
      }
    }
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2027-01-01',
      latestNumber: 42,
      updateType: 'replace',
    });
    expect({ history, suspects, allSuspects, testimonies, counts }).toEqual(original);
  });

  it('prioritizes persisted usage before crowdsourced totals for questions and extras', () => {
    const history = makeHistory({ used: [`q0${SEPARATOR}10`, `us-gb-8${SEPARATOR}10`] });
    const result = buildDailyTaNaCaraGames(1, history, allSuspects, testimonies, counts, suspects);
    const entry = result.entries['2026-12-31'];
    expect(entry.testimonies.map((question) => question.testimonyId)).not.toContain('q0');
    expect(entry.testimonies[0].testimonyId).toBe('q1');
    expect(entry.suspectsIds).not.toContain('us-gb-8');
    expect(entry.suspectsIds[0]).toBe('us-gb-9');
  });

  it.each(['few', 'missing'] as const)('reports insufficient or missing testimony data (%s)', (scenario) => {
    const result = buildDailyTaNaCaraGames(
      1,
      makeHistory(),
      allSuspects,
      scenario === 'missing' ? {} : testimonies,
      scenario === 'few' ? counts.slice(0, 14) : counts,
      suspects,
    );
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([
      expect.stringMatching(
        /^Day 2026-12-31: (Critical: Not enough valid testimonies|Testimony data missing)/,
      ),
    ]);
  });

  it('does not build questions or advance counters for an empty batch', () => {
    const history = makeHistory();
    const result = buildDailyTaNaCaraGames(0, history, [], {}, [], {});
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expect(result.historyUpdate.latestDate).toBe(history.latestDate);
    expect(result.historyUpdate.latestNumber).toBe(history.latestNumber);
  });
});
