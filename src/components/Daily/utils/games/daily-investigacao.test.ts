import type { CrimeReasonData, SuspectCardData } from '@types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  makeSuspect,
  makeTestimony,
  resetRandomness,
} from './daily-builders.test-utils';
import { buildDailyInvestigacaoGames, type DailyInvestigacaoEntry } from './daily-investigacao';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('@components/Testimonies/hooks/useTestimoniesResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const featureNames = ['glasses', 'hat', 'beard', 'mustache', 'earrings', 'necklace', 'scarf', 'tie'];
const suspects: Dictionary<SuspectCardData> = Object.fromEntries(
  Array.from({ length: 32 }, (_, index) => {
    const id = `us-${index}`;
    return [
      id,
      makeSuspect(
        id,
        featureNames.filter((_, bit) => (index + bit * 7) % (bit + 3) === 0),
      ),
    ];
  }),
);
const questions = Object.fromEntries(
  Array.from({ length: 5 }, (_, bit) => {
    const id = `q${bit}`;
    return [id, { ...makeTestimony(id), nsfw: true }];
  }),
);
const answers: Parameters<typeof buildDailyInvestigacaoGames>[4] = Object.fromEntries(
  Object.keys(questions).map((id, bit) => [
    id,
    Object.fromEntries(Object.keys(suspects).map((suspectId, index) => [suspectId, !!(index & (1 << bit))])),
  ]),
);
const features: Parameters<typeof buildDailyInvestigacaoGames>[5] = Object.fromEntries(
  featureNames.map((feature) => [
    feature,
    Object.fromEntries(
      Object.values(suspects)
        .filter((suspect) => suspect.features.includes(feature))
        .map((suspect) => [suspect.id, true]),
    ),
  ]),
);
const reasons: Dictionary<CrimeReasonData> = {
  general: { id: 'general', title: { pt: 'Motivo geral', en: 'General motive' }, feature: 'general' },
};

const expectClues = (entry: DailyInvestigacaoEntry) => {
  const ids = entry.suspects.map((suspect) => suspect.id);
  const total = ids.length;
  expect(new Set(ids).size).toBe(total);
  expect(ids).toContain(entry.culpritId);
  for (const clue of [...entry.statements, ...entry.additionalStatements]) {
    expect(clue.excludes).not.toContain(entry.culpritId);
    expect(clue.excludes.length).toBeGreaterThan(0);
    expect(clue.excludes.every((id) => ids.includes(id))).toBe(true);
    if (clue.type === 'testimony') {
      const questionId = clue.key.replace('testimony.', '');
      const culpritAnswer = answers[questionId][entry.culpritId];
      expect([...clue.excludes].sort()).toEqual(
        ids.filter((id) => answers[questionId][id] !== culpritAnswer).sort(),
      );
      expect(clue.text).toContain(questions[questionId].statement.toLowerCase());
    } else if (clue.type === 'feature') {
      const feature = clue.key.replace('not.feature.', '');
      expect(suspects[entry.culpritId].features).not.toContain(feature);
      expect([...clue.excludes].sort()).toEqual(
        ids.filter((id) => suspects[id].features.includes(feature)).sort(),
      );
    } else {
      const key = clue.key.replace('not.grid.', '');
      const positions = ids
        .map((_, index) => index)
        .filter((index) =>
          key === 'corners'
            ? [0, 3, total - 4, total - 1].includes(index)
            : key.startsWith('row')
              ? Math.floor(index / 4) === Number(key.slice(3)) - 1
              : index % 4 === Number(key.slice(6)) - 1,
        );
      expect(clue.excludes).toEqual(positions.map((position) => ids[position]));
    }
  }
  const excluded = new Set(entry.statements.flatMap((clue) => clue.excludes));
  expect(ids.filter((id) => !excluded.has(id))).toEqual([entry.culpritId]);
};

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyInvestigacaoGames', () => {
  it.each([1, 42, 99])('generates solvable weekday/weekend investigations (seed %i)', (seed) => {
    resetRandomness(seed);
    const history = makeHistory({ latestDate: '2026-10-15', used: ['us-0::general::testimony.q0'] });
    const original = structuredClone({ history, suspects, questions, answers, features, reasons });
    const result = buildDailyInvestigacaoGames(2, history, suspects, questions, answers, features, reasons);
    expect(result.errors).toEqual([]);
    expectBatch(result.entries, ['2026-10-16', '2026-10-17'], history, 'investigacao');
    expect(new Set(Object.values(result.entries).map((entry) => entry.culpritId)).size).toBe(2);
    for (const entry of Object.values(result.entries)) {
      const weekend = entry.id === '2026-10-17';
      expect(entry.suspects).toHaveLength(weekend ? 16 : 12);
      expect(entry.statements).toHaveLength(weekend ? 8 : 6);
      expect(entry.additionalStatements).toHaveLength(3);
      expect(entry.statements.map((clue) => clue.type)).toEqual(
        Array.from({ length: weekend ? 4 : 3 }, () => ['testimony', 'feature']).flat(),
      );
      expect(entry.culpritId).not.toBe('us-0');
      expect(entry.reason).toEqual(reasons.general.title);
      expect(entry.setId).toBe(`${entry.culpritId}::general::${entry.statements[0].key}`);
      expect(entry.isNsfw).toBe(true);
      expect(entry.level).toBeGreaterThanOrEqual(1);
      expect(entry.level).toBeLessThanOrEqual(3);
      expectClues(entry);
      for (const suspect of entry.suspects) {
        expect(suspect.name).toEqual(suspects[suspect.id].name);
        expect(suspect.gender).toBe(suspects[suspect.id].gender);
      }
    }
    expect(result.historyUpdate).toEqual({
      latestDate: '2026-10-17',
      latestNumber: 42,
      used: Object.values(result.entries).map((entry) => entry.setId),
      updateType: 'add',
    });
    expect({ history, suspects, questions, answers, features, reasons }).toEqual(original);
  });

  it('returns the explicit unknown motive fallback when no motive matches', () => {
    const result = buildDailyInvestigacaoGames(1, makeHistory(), suspects, questions, answers, features, {});
    expect(result.errors).toEqual([]);
    expect(result.entries['2026-12-31'].reason).toEqual({ pt: 'Motivo desconhecido', en: 'Unknown reason' });
    expect(result.entries['2026-12-31'].setId).toContain('::unknown::');
  });

  it('only chooses a feature-compatible motive and keeps safe testimonies non-NSFW', () => {
    const safeQuestions = Object.fromEntries(
      Object.entries(questions).map(([id, question]) => [id, { ...question, nsfw: false }]),
    );
    const matchingSuspects = Object.fromEntries(
      Object.entries(suspects).map(([id, suspect]) => [
        id,
        { ...suspect, features: [...suspect.features, 'shared'] },
      ]),
    );
    const matchingReasons: Dictionary<CrimeReasonData> = {
      match: { id: 'match', title: { pt: 'Compativel', en: 'Compatible' }, feature: 'shared' },
      mismatch: { id: 'mismatch', title: { pt: 'Incompativel', en: 'Incompatible' }, feature: 'absent' },
    };
    const result = buildDailyInvestigacaoGames(
      1,
      makeHistory(),
      matchingSuspects,
      safeQuestions,
      answers,
      features,
      matchingReasons,
    );
    expect(result.errors).toEqual([]);
    expect(result.entries['2026-12-31'].reason).toEqual(matchingReasons.match.title);
    expect(result.entries['2026-12-31'].isNsfw).toBe(false);
  });

  it('reports an impossible scenario after a bounded search', () => {
    const result = buildDailyInvestigacaoGames(1, makeHistory(), {}, {}, {}, {}, {});
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([
      'Day 2026-12-31: Exhausted 500 attempts without finding a doable scenario.',
    ]);
  });

  it('does not consume suspects or advance history for zero games', () => {
    const history = makeHistory();
    const result = buildDailyInvestigacaoGames(0, history, suspects, questions, answers, features, reasons);
    expect(result.entries).toEqual({});
    expect(result.errors).toEqual([]);
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
