import type { ItemAttributeData, ItemAttributesValuesData, ItemData } from '@types';
import { ATTRIBUTE_VALUE } from '@utils/constants';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDailyAlienadoGames } from './daily-alienado';
import {
  expectBatch,
  expectUnchangedHistory,
  makeHistory,
  resetRandomness,
} from './daily-builders.test-utils';

vi.mock('@components/Daily/hooks/useParsedHistory', () => ({}));
vi.mock('@hooks/useTDResource', () => ({}));
vi.mock('./debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) => (await import('./daily-builders.test-utils')).mockLodash(original));

const attributes: Dictionary<ItemAttributeData> = Object.fromEntries(
  ['a', 'b', 'c', 'd'].map((id) => [
    id,
    {
      id,
      name: { pt: id, en: id },
      description: { pt: `Description ${id}`, en: id },
      level: 1,
      priority: 1,
      spriteId: '0',
      keywords: '',
    },
  ]),
);
const values: Dictionary<ItemAttributesValuesData> = Object.fromEntries(
  Array.from({ length: 64 }, (_, index) => {
    const mask = Math.floor(index / 4);
    const id = String(index);
    return [
      id,
      {
        id,
        complete: index !== 1,
        attributes: Object.fromEntries(
          Object.keys(attributes).map((key, bit) => [
            key,
            mask & (1 << bit) ? ATTRIBUTE_VALUE.DETERMINISTIC : ATTRIBUTE_VALUE.UNRELATED,
          ]),
        ),
      },
    ];
  }),
);
const items: Dictionary<ItemData> = Object.fromEntries(
  Object.keys(values).map((id) => [id, { id, name: { pt: id, en: id }, nsfw: id === '0' }]),
);

beforeEach(() => resetRandomness());
afterEach(() => vi.restoreAllMocks());

describe('buildDailyAlienadoGames', () => {
  it('creates fresh attribute triples with valid examples, requests, solutions and weekend distractors', () => {
    const history = makeHistory();
    const original = structuredClone({ history, attributes, values, items });
    const result = buildDailyAlienadoGames(4, history, attributes, values, items);
    expect(result.errors).toEqual([]);
    expectBatch(
      result.entries,
      ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'],
      history,
      'alienado',
    );
    expect(new Set(result.historyUpdate.used).size).toBe(4);
    for (const entry of Object.values(result.entries)) {
      const weekend = entry.id === '2027-01-02' || entry.id === '2027-01-03';
      expect(entry.attributes).toHaveLength(3);
      expect(new Set(entry.attributes.map((attribute) => attribute.spriteId)).size).toBe(3);
      expect(entry.setId).toBe(
        entry.attributes
          .map((attribute) => attribute.id)
          .sort()
          .join('-'),
      );
      expect(entry.requests).toHaveLength(4);
      expect(entry.solution).toBe(entry.requests.map((request) => request.itemId).join('-'));
      expect(entry.itemsIds).toHaveLength(weekend ? 5 : 4);
      expect(new Set(entry.itemsIds).size).toBe(entry.itemsIds.length);
      const examples = entry.attributes.flatMap((attribute) => {
        expect(attribute.name).toBe(attributes[attribute.id].name.pt);
        expect(attribute.description).toBe(attributes[attribute.id].description.pt);
        expect(attribute.itemsIds.length).toBeGreaterThan(0);
        for (const id of attribute.itemsIds) {
          expect(values[id].attributes[attribute.id]).toBe(10);
          expect(
            entry.attributes
              .filter((other) => other.id !== attribute.id)
              .every((other) => values[id].attributes[other.id] === -3),
          ).toBe(true);
        }
        return attribute.itemsIds;
      });
      for (const request of entry.requests) {
        expect(entry.itemsIds).toContain(request.itemId);
        expect(examples).not.toContain(request.itemId);
        const matchingSprites = entry.attributes
          .filter((attribute) => values[request.itemId].attributes[attribute.id] > 0)
          .map((attribute) => attribute.spriteId);
        expect([...request.spritesIds].sort()).toEqual(matchingSprites.sort());
      }
      const distractors = entry.itemsIds.filter(
        (id) => !entry.requests.some((request) => request.itemId === id),
      );
      expect(distractors).toHaveLength(weekend ? 1 : 0);
      expect(
        distractors.every((id) =>
          entry.attributes.every((attribute) => values[id].attributes[attribute.id] === -3),
        ),
      ).toBe(true);
      for (const id of [...entry.itemsIds, ...examples]) {
        expect(items[id].nsfw).not.toBe(true);
        expect(values[id].complete).toBe(true);
      }
    }
    expect(result.historyUpdate).toMatchObject({
      latestDate: '2027-01-03',
      latestNumber: 44,
      updateType: 'add',
    });
    expect({ history, attributes, values, items }).toEqual(original);
  });

  it('recycles historical triples and marks history for replacement', () => {
    const used = ['a-b-c', 'a-b-d', 'a-c-d', 'b-c-d'];
    const result = buildDailyAlienadoGames(2, makeHistory({ used }), attributes, values, items);
    expect(Object.keys(result.entries)).toHaveLength(2);
    expect(result.historyUpdate.used.every((id) => used.includes(id))).toBe(true);
    expect(result.historyUpdate.updateType).toBe('replace');
    expect(result.errors).toEqual([
      'Not enough fresh valid Alienado games found. Recycling historical data.',
    ]);
  });

  it('repeats a feasible game when the attribute library contains only one triple', () => {
    const result = buildDailyAlienadoGames(
      2,
      makeHistory(),
      { a: attributes.a, b: attributes.b, c: attributes.c },
      values,
      items,
    );
    expect(result.historyUpdate.used).toEqual(['a-b-c', 'a-b-c']);
    expect(Object.keys(result.entries)).toHaveLength(2);
    expect(result.errors).toHaveLength(1);
  });

  it.each(['attributes', 'items'] as const)(
    'rejects insufficient %s without advancing history',
    (missing) => {
      const history = makeHistory();
      const result = buildDailyAlienadoGames(
        1,
        history,
        missing === 'attributes' ? {} : attributes,
        missing === 'items' ? {} : values,
        items,
      );
      expect(result.entries).toEqual({});
      expect(result.errors).toEqual([
        'Critical: Insufficient attributes or items to generate Alienado games.',
      ]);
      expectUnchangedHistory(result.historyUpdate, history);
    },
  );

  it('bounds unsuccessful proposals and reports an unsatisfiable attribute pool', () => {
    const history = makeHistory();
    const result = buildDailyAlienadoGames(
      1,
      history,
      attributes,
      {
        same: { id: 'same', complete: true, attributes: { a: 10, b: 10, c: 10, d: 10 } },
      },
      { same: { id: 'same', name: { pt: 'same', en: 'same' } } },
    );
    expect(result.entries).toEqual({});
    expect(result.errors).toContain(
      'Critical: Failed to generate any valid Alienado games after 2000 attempts.',
    );
    expectUnchangedHistory(result.historyUpdate, history);
  });
});
