import { describe, expect, it } from 'vitest';
import { isArchiveDate, lastPublishedDate, planDailyArchive } from './dailyArchivePlan';

const puzzle = (number: number, id: string, extra = {}) => ({ number, id, ...extra });
const files = (data: Dictionary<unknown>) =>
  new Map(Object.entries(data).map(([name, value]) => [`daily-archive-${name}.json`, JSON.stringify(value)]));
const readChange = (plan: ReturnType<typeof planDailyArchive>, name: string): unknown => {
  const file = plan.changes.get(`daily-archive-${name}.json`);
  if (!file) throw new Error(`Missing change for ${name}`);
  return JSON.parse(file.content);
};

describe('Daily archive planning', () => {
  it('fills only missing fields, splits by number, includes contributions, and is idempotent', () => {
    const zero = puzzle(0, '2023-11-04', { type: 'arte-ruim' });
    const hundred = puzzle(100, '2024-05-01', { text: '', metadata: { kept: false, requested: null } });
    const older = puzzle(99, '2024-04-30');
    const archives = files({ 'arte-ruim-100': { 0: zero, 99: older, 100: hundred } });
    const docs = new Map([
      [
        '2024-05-01',
        {
          challenges: {
            'arte-ruim': puzzle(100, '2024-05-01', {
              text: 'Drawing',
              metadata: { kept: true, requested: 0 },
            }),
          },
          contributions: { picaco: puzzle(200, '2024-05-01') },
        },
      ],
      [
        '2024-05-02',
        {
          challenges: { 'arte-ruim': puzzle(101, '2024-05-02') },
          contributions: { picaco: puzzle(201, '2024-05-02') },
        },
      ],
    ]);

    const plan = planDailyArchive(archives, docs);
    expect(plan).toMatchObject({ added: 3, filled: 1, warnings: [expect.stringContaining('metadata.kept')] });
    expect(readChange(plan, 'arte-ruim-100')).toEqual({
      0: zero,
      99: older,
      100: puzzle(100, '2024-05-01', { text: 'Drawing', metadata: { kept: false, requested: 0 } }),
    });
    expect(readChange(plan, 'arte-ruim-200')).toEqual({ 101: puzzle(101, '2024-05-02') });
    expect(readChange(plan, 'picaco-200')).toEqual({ 200: puzzle(200, '2024-05-01') });
    expect(readChange(plan, 'picaco-300')).toEqual({ 201: puzzle(201, '2024-05-02') });

    for (const [name, { content }] of plan.changes) archives.set(name, content);
    expect(planDailyArchive(archives, docs).changes.size).toBe(0);
  });

  it('exports legacy top-level game entries and canonicalizes renamed game slugs', () => {
    const entries = [
      ['2024-05-01', 'comunicacao-alienigena', 'alienado'],
      ['2024-05-02', 'teoria-de-conjuntos', 'conjuntos'],
      ['2024-05-03', 'controle-de-estoque', 'estoquista'],
      ['2024-05-04', 'portais-magicos', 'portais'],
      ['2024-05-05', 'espionagem', 'investigacao'],
      ['2024-05-06', 'vitrais', 'vitral'],
      ['2024-05-07', 'artista', 'picaco'],
    ] as const;
    const docs = new Map(
      entries.map(([date, oldName], index) => [
        date,
        {
          [oldName]: puzzle(index + 1, date, { type: oldName }),
          metadata: { dictionary: { word: 'ignored' } },
        },
      ]),
    );

    const plan = planDailyArchive(new Map(), docs);
    expect(plan).toMatchObject({ added: entries.length, filled: 0, warnings: [] });
    for (const [, , game] of entries) {
      expect(readChange(plan, `${game}-100`)).toEqual({
        [entries.findIndex((entry) => entry[2] === game) + 1]: expect.objectContaining({
          type: entries.find((entry) => entry[2] === game)?.[1],
        }),
      });
    }
    expect(plan.changes.has('daily-archive-ignored-100.json')).toBe(false);
  });

  it('preserves repeated puzzle numbers from different dates with stable date-qualified keys', () => {
    const first = puzzle(1, '2024-05-01', { type: 'palavreado', words: ['first'] });
    const second = puzzle(1, '2024-05-03', { type: 'palavreado', words: ['second'] });
    const documents = new Map([
      [first.id, { palavreado: first }],
      [second.id, { palavreado: second }],
    ]);
    const archives = new Map<string, string>();

    const plan = planDailyArchive(archives, documents);
    expect(plan).toMatchObject({ added: 2, warnings: [] });
    expect(readChange(plan, 'palavreado-100')).toEqual({
      1: first,
      '1-2024-05-03': second,
    });
    for (const [name, { content }] of plan.changes) archives.set(name, content);
    expect(planDailyArchive(archives, documents).changes.size).toBe(0);
  });

  it('keeps the identical boundary duplicate in its proper chunk', () => {
    const entry = puzzle(300, '2025-03-26');
    const next = puzzle(301, '2025-03-27');
    const archives = files({ 'filmaco-300': { 300: entry }, 'filmaco-400': { 300: entry, 301: next } });
    const plan = planDailyArchive(archives, new Map([['2025-03-26', { challenges: { filmaco: entry } }]]));
    expect([...plan.changes.keys()]).toEqual(['daily-archive-filmaco-400.json']);
    expect(readChange(plan, 'filmaco-400')).toEqual({ 301: next });
  });

  it('proposes current filenames only with matching puzzle numbers and dates', () => {
    const old = puzzle(100, '2025-02-16', { type: 'comunicação-alienígena' });
    const same = puzzle(100, '2025-02-16', { type: 'alienado' });
    const next = puzzle(101, '2025-02-17', { type: 'alienado' });
    const archives = files({ 'comunicacao-alienigena-100': { 100: old } });
    const docs = new Map<string, unknown>([['2025-02-17', { challenges: { alienado: next } }]]);
    const unverified = planDailyArchive(archives, docs);
    expect(unverified.changes.size).toBe(0);
    expect(unverified.renames.size).toBe(0);
    expect(unverified.warnings).toEqual([expect.stringContaining('could not confirm continuity')]);
    docs.set('2025-02-16', { challenges: { alienado: same } });

    const verified = planDailyArchive(archives, docs);
    expect([...verified.renames]).toEqual([
      ['daily-archive-comunicacao-alienigena-100.json', 'daily-archive-alienado-100.json'],
    ]);
    expect([...verified.changes.keys()]).toEqual(['daily-archive-alienado-200.json']);
    expect(readChange(verified, 'alienado-200')).toEqual({ 101: next });

    const migrated = files({ 'alienado-100': { 100: old } });
    docs.set('2025-02-16', { challenges: { 'comunicação-alienígena': old } });
    const afterRename = planDailyArchive(migrated, docs);
    expect(afterRename.renames.size).toBe(0);
    expect([...afterRename.changes.keys()]).toEqual(['daily-archive-alienado-200.json']);

    const colliding = new Map([...archives, ...migrated]);
    const collision = planDailyArchive(colliding, docs);
    expect(collision.changes.size).toBe(0);
    expect(collision.renames.size).toBe(0);
    expect(collision.warnings).toEqual([expect.stringContaining('review the collision')]);
  });

  it('proposes renaming the empty Portais placeholder to the first numbered file', () => {
    const portais = puzzle(1, '2025-02-17', { type: 'portais' });
    const plan = planDailyArchive(
      files({ 'portais-magicos': {} }),
      new Map([['2025-02-17', { challenges: { portais } }]]),
    );
    expect([...plan.renames]).toEqual([
      ['daily-archive-portais-magicos.json', 'daily-archive-portais-100.json'],
    ]);
    expect([...plan.changes.keys()]).toEqual(['daily-archive-portais-100.json']);
    expect(readChange(plan, 'portais-100')).toEqual({ 1: portais });
  });

  it('preserves empty Alienado slots and replaces them when the puzzles become available', () => {
    const old = puzzle(99, '2025-02-16', { type: 'comunicação-alienígena' });
    const anchor = puzzle(103, '2025-02-20', { type: 'alienado' });
    const recovered = puzzle(102, '2025-02-19', { type: 'alienado' });
    const archives = files({
      'alienado-100': { 99: old, 100: {} },
      'alienado-200': { 101: {}, 102: {}, 103: anchor },
    });
    const docs = new Map([
      [anchor.id, { challenges: { alienado: anchor } }],
      [recovered.id, { challenges: { alienado: recovered } }],
    ]);

    const plan = planDailyArchive(archives, docs);
    expect(plan).toMatchObject({ added: 0, filled: 1, warnings: [] });
    expect([...plan.changes.keys()]).toEqual(['daily-archive-alienado-200.json']);
    expect(readChange(plan, 'alienado-200')).toEqual({ 101: {}, 102: recovered, 103: anchor });
    expect(plan.changes.get('daily-archive-alienado-200.json')?.count).toBe(2);
    for (const [name, { content }] of plan.changes) archives.set(name, content);
    expect(planDailyArchive(archives, docs).changes.size).toBe(0);
  });

  it('reports identity collisions and rejects malformed persisted data', () => {
    const archives = files({ 'filmaco-100': { 2: puzzle(2, '2024-05-01') } });
    const docs = new Map([['2024-05-01', { challenges: { filmaco: puzzle(1, '2024-05-01') } }]]);
    const plan = planDailyArchive(archives, docs);
    expect(plan.changes.size).toBe(0);
    expect(plan.warnings).toEqual([expect.stringContaining('date or numbering conflict')]);
    expect(() => planDailyArchive(files({ 'filmaco-100': { 2: puzzle(1, '2024-05-02') } }), docs)).toThrow(
      'invalid puzzle at key 2',
    );
    expect(() => planDailyArchive(files({ 'filmaco-100': { 2: {} } }), docs)).toThrow(
      'invalid puzzle at key 2',
    );
    expect(() => planDailyArchive(files({ 'alienado-100': { '02': {} } }), docs)).toThrow(
      'invalid puzzle at key 02',
    );
  });
});

it('uses the Diário calendar when determining the last safe publication date', () => {
  expect(lastPublishedDate(new Date('2026-01-01T01:00:00Z'))).toBe('2025-12-30');
  expect(lastPublishedDate(new Date('2026-01-01T03:00:00Z'))).toBe('2025-12-31');
  expect(isArchiveDate('2026-02-29')).toBe(false);
});
