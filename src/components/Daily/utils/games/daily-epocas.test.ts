import type { DailyHistoryYearEventsData } from '@types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { expectBatch, makeHistory, resetRandomness } from './daily-builders.test-utils';
import { buildDailyEpocasGames } from './daily-epocas';

vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const categories = ['brasil', 'esportes', 'mundo', 'pop'] as const;
const records: DailyHistoryYearEventsData[] = [-10, -5, 1, 2, 6, 11, 16, 21, 22].map((year) => ({
  year,
  events: categories.map((category) => ({ category, text: `${category} event ${year}` })),
}));
const dataset = Object.fromEntries(records.map((record) => [record.year, record]));

beforeEach(() => resetRandomness());

describe('buildDailyEpocasGames', () => {
  it('builds a full week with the correct counts, year gaps, event categories, and shuffled order', () => {
    const history = makeHistory({ latestDate: '2026-12-27' });
    const dates = [
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ];
    const original = structuredClone(dataset);
    const { entries, errors, historyUpdate } = buildDailyEpocasGames(7, history, dataset);

    expect(errors).toEqual([]);
    expectBatch(entries, dates, history, 'epocas');
    expect(Object.values(entries).map(({ events }) => events.length)).toEqual([5, 5, 7, 7, 5, 5, 5]);
    for (const { events, setId } of Object.values(entries)) {
      expect(setId).toBe('history-year-events-pt');
      const years = events.map(({ year }) => year);
      const sorted = years.toSorted((a, b) => a - b);
      expect(years).not.toEqual(sorted);
      expect(years).not.toEqual(sorted.toReversed());
      expect(sorted.slice(1).every((year, index) => year - sorted[index] >= 5)).toBe(true);

      const counts: Dictionary<number> = {};
      for (const { year, event } of events) {
        const source = dataset[year].events.find(({ text }) => text === event);
        expect(source).toBeDefined();
        if (!source) throw new Error('Generated event is absent from its source year.');
        counts[source.category] = (counts[source.category] ?? 0) + 1;
      }
      expect(Object.values(counts).every((count) => count <= 2)).toBe(true);
    }
    expect(dataset).toEqual(original);
    expect(historyUpdate).toMatchObject({ latestDate: dates.at(-1), latestNumber: history.latestNumber + 7 });
  });

  it('stops at the first unsatisfiable date without advancing history past it', () => {
    const history = makeHistory({ latestDate: '2026-12-28' });
    const limited = Object.fromEntries(
      records.map(({ year, events }) => [year, { year, events: events.slice(0, 3) }]),
    );
    const result = buildDailyEpocasGames(3, history, limited);

    expectBatch(result.entries, ['2026-12-29'], history, 'epocas');
    expect(result.errors).toEqual([expect.stringContaining('Could not select 7 events for 2026-12-30')]);
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2026-12-29',
      latestNumber: history.latestNumber + 1,
    });
  });
});
