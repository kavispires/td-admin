import type { useDrawingsResourceData } from '@components/ArteRuim/hooks/useArteRuimDrawings';
import type { DrawingData, SuspectCardData, TestimonyStatementCardData } from '@types';
import { expect, vi } from 'vitest';
import type { ParsedDailyHistoryEntry } from '../types';

export const makeHistory = (overrides: Partial<ParsedDailyHistoryEntry> = {}): ParsedDailyHistoryEntry => ({
  latestDate: '2026-12-30',
  latestNumber: 40,
  used: [],
  reset: 0,
  ...overrides,
});

let seed = 42;
const nextRandom = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

export const resetRandomness = (initialSeed = 42) => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
  seed = initialSeed;
  vi.spyOn(Math, 'random').mockImplementation(nextRandom);
};

export const mockLodash = async (importOriginal: <T>() => Promise<T>) => {
  const { default: actual } = await importOriginal<{ default: typeof import('lodash') }>();
  const shuffle = <T>(collection: ArrayLike<T> | Dictionary<T> | null | undefined): T[] => {
    const values = actual.toArray(collection);
    for (let index = values.length - 1; index > 0; index--) {
      const other = Math.floor(nextRandom() * (index + 1));
      [values[index], values[other]] = [values[other], values[index]];
    }
    return values;
  };
  return {
    ...actual,
    default: actual,
    shuffle: vi.fn(shuffle),
    sample: vi.fn(<T>(collection: ArrayLike<T> | Dictionary<T> | null | undefined): T | undefined => {
      const values = actual.toArray(collection);
      return values[Math.floor(nextRandom() * values.length)];
    }),
    sampleSize: vi.fn(<T>(collection: ArrayLike<T> | Dictionary<T>, count = 1): T[] =>
      shuffle(collection).slice(0, Math.max(0, count)),
    ),
    random: vi.fn((lower: number, upper: number) => lower + Math.floor(nextRandom() * (upper - lower + 1))),
  };
};

export const expectBatch = (
  entries: Dictionary<{ id: string; number: number; type: string }>,
  dates: string[],
  history: ParsedDailyHistoryEntry,
  type: string,
) => {
  expect(Object.keys(entries)).toEqual(dates);
  dates.forEach((date, index) => {
    expect(entries[date]).toMatchObject({
      id: date,
      number: history.latestNumber + index + 1,
      type,
    });
  });
};

export const expectUnchangedHistory = (
  update: { latestDate: string; latestNumber: number; used: string[] },
  history: ParsedDailyHistoryEntry,
) => {
  expect(update).toMatchObject({
    latestDate: history.latestDate,
    latestNumber: history.latestNumber,
    used: [],
  });
};

export const makeDrawing = (id: string, count = 3): DrawingData => ({
  id,
  text: `Card ${id}`,
  drawings: Array.from({ length: count }, (_, index) => ({
    id: `${id}-${index}`,
    drawing: `<svg>${id}-${index}</svg>`,
    artistId: `artist-${index}`,
    createdAt: index,
  })),
  updatedAt: 0,
});

export const makeDrawingsQuery = (
  drawings: Dictionary<DrawingData>,
): ReturnType<typeof useDrawingsResourceData> => ({
  isLoading: false,
  error: null,
  hasResponseData: Object.keys(drawings).length > 0,
  hasFirestoreData: false,
  drawings,
  drawingsPerArtist: [],
  dataUpdatedAt: 0,
});

export const makeSuspect = (id: string, features: string[] = []): SuspectCardData => ({
  id,
  name: { pt: `Nome ${id}`, en: `Name ${id}` },
  persona: { pt: '', en: '' },
  deck: 'adult',
  gender: 'male',
  race: 'white',
  age: '30-40',
  height: 'medium',
  build: 'average',
  features,
});

export const makeTestimony = (id: string): TestimonyStatementCardData => ({
  id,
  statement: `Gosta de ${id}`,
  deck: 'family',
  level: 1,
});
