import { isEqual } from 'lodash';

type JsonRecord = Dictionary<unknown>;
type Puzzle = { id: string; number: number; type?: string } & JsonRecord;
type ArchiveFamily = {
  files: Set<string>;
  puzzles: Map<string, Puzzle>;
  placeholders: Set<number>;
  unnumbered: boolean;
  blocked: boolean;
};

const ARCHIVE_NAME = /^daily-archive-([a-z0-9]+(?:-[a-z0-9]+)*?)(?:-(\d+))?\.json$/;
const RENAMED_GAMES = new Map([
  ['comunicacao-alienigena', 'alienado'],
  ['teoria-de-conjuntos', 'conjuntos'],
  ['controle-de-estoque', 'estoquista'],
  ['portais-magicos', 'portais'],
  ['espionagem', 'investigacao'],
  ['vitrais', 'vitral'],
  ['artista', 'picaco'],
]);

export const ARCHIVE_START = '2024-05-01';

export function isArchiveDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function lastPublishedDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).formatToParts(now);
  const part = (key: string) => parts.find(({ type }) => type === key)?.value;
  const today = new Date(`${part('year')}-${part('month')}-${part('day')}T00:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 1);
  return today.toISOString().slice(0, 10);
}

export const isDailyArchiveFile = (name: string) => ARCHIVE_NAME.test(name);

function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isPuzzle(value: unknown): value is Puzzle {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isArchiveDate(value.id) &&
    typeof value.number === 'number' &&
    Number.isSafeInteger(value.number) &&
    value.number >= 0 &&
    (value.type === undefined || (typeof value.type === 'string' && value.type.length > 0))
  );
}

function slug(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

function puzzleIdentity({ id, number }: Puzzle) {
  return `${number}:${id}`;
}

function mergeFields(
  existing: JsonRecord,
  incoming: JsonRecord,
  path = '',
): { value: JsonRecord; conflicts: string[]; filled: boolean } {
  const value = { ...existing };
  const conflicts: string[] = [];
  let filled = false;
  for (const [key, next] of Object.entries(incoming)) {
    if (key === '__proto__') throw new Error('Invalid archive field: __proto__.');
    const current = Object.hasOwn(existing, key) ? existing[key] : undefined;
    const field = `${path}${key}`;
    if (next === undefined || next === null || next === '') continue;
    if (current === undefined || current === null || current === '') {
      value[key] = next;
      filled = true;
    } else if (isRecord(current) && isRecord(next)) {
      const merged = mergeFields(current, next, `${field}.`);
      value[key] = merged.value;
      filled ||= merged.filled;
      conflicts.push(...merged.conflicts);
    } else if (!isEqual(current, next)) {
      conflicts.push(field);
    }
  }
  return { value, filled, conflicts };
}

function newFamily(): ArchiveFamily {
  return { files: new Set(), puzzles: new Map(), placeholders: new Set(), unnumbered: false, blocked: false };
}

export type DailyArchivePlan = ReturnType<typeof planDailyArchive>;

/** Reconciles archive snapshots and dated Firestore documents without writing either source. */
export function planDailyArchive(
  files: ReadonlyMap<string, string>,
  documents: ReadonlyMap<string, unknown>,
) {
  const originals = new Map<string, JsonRecord>();
  const families = new Map<string, ArchiveFamily>();
  const warnings: string[] = [];
  const changes = new Map<string, { content: string; count: number }>();
  const renames = new Map<string, string>();
  let added = 0;
  let filled = 0;

  for (const [name, text] of files) {
    const match = ARCHIVE_NAME.exec(name);
    if (!match) continue;
    const [, game, batch] = match;
    if (batch && (!/^[1-9]\d*$/.test(batch) || !Number.isSafeInteger(Number(batch)) || Number(batch) % 100)) {
      throw new Error(`Invalid chunk number in ${name}.`);
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(`${name}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!isRecord(data)) throw new Error(`${name} must contain an object keyed by puzzle number.`);
    originals.set(name, data);
    const family = families.get(game) ?? newFamily();
    family.files.add(name);
    family.unnumbered ||= !batch;
    families.set(game, family);
    for (const [key, puzzle] of Object.entries(data)) {
      if (
        game === 'alienado' &&
        /^[1-9]\d*$/.test(key) &&
        Number.isSafeInteger(Number(key)) &&
        isRecord(puzzle) &&
        !Object.keys(puzzle).length
      ) {
        family.placeholders.add(Number(key));
        continue;
      }
      if (!isPuzzle(puzzle) || (key !== String(puzzle.number) && key !== `${puzzle.number}-${puzzle.id}`)) {
        throw new Error(`${name}: invalid puzzle at key ${key}.`);
      }
      const identity = puzzleIdentity(puzzle);
      const dateConflict = [...family.puzzles.values()].find(
        (entry) => entry.id === puzzle.id && entry.number !== puzzle.number,
      );
      if (dateConflict) {
        warnings.push(`${game} #${key}: conflicting archive date ${puzzle.id}.`);
        family.blocked = true;
        continue;
      }
      const previous = family.puzzles.get(identity);
      if (!previous) {
        family.puzzles.set(identity, puzzle);
        continue;
      }
      const merged = mergeFields(previous, puzzle);
      if (merged.conflicts.length) {
        warnings.push(`${game} #${key}: conflicting archive duplicates (${merged.conflicts.join(', ')}).`);
        family.blocked = true;
      } else {
        family.puzzles.set(identity, { ...previous, ...merged.value });
      }
    }
  }

  const incoming = new Map<string, Map<string, Puzzle>>();
  const dateByGame = new Map<string, Map<string, string>>();
  for (const [date, doc] of documents) {
    if (!isArchiveDate(date) || !isRecord(doc) || (doc.id !== undefined && doc.id !== date)) {
      throw new Error(`Invalid Diário document: ${date}.`);
    }
    const addPuzzle = (key: string, puzzle: unknown, group: string) => {
      if (puzzle === null) return;
      const sourceGame = slug(key);
      const game = RENAMED_GAMES.get(sourceGame) ?? sourceGame;
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(game) || !isPuzzle(puzzle) || puzzle.id !== date) {
        throw new Error(`${date}: invalid ${group} puzzle for ${key}.`);
      }
      const entries = incoming.get(game) ?? new Map<string, Puzzle>();
      const dates = dateByGame.get(game) ?? new Map<string, string>();
      const identity = puzzleIdentity(puzzle);
      const existing = entries.get(identity);
      const existingDate = dates.get(date);
      if (
        existing
          ? !isEqual({ ...existing, type: undefined }, { ...puzzle, type: undefined })
          : existingDate !== undefined && existingDate !== identity
      ) {
        throw new Error(`${game}: conflicting Firestore puzzles for #${puzzle.number} on ${date}.`);
      }
      if (!existing || sourceGame === game) entries.set(identity, puzzle);
      dates.set(date, identity);
      incoming.set(game, entries);
      dateByGame.set(game, dates);
    };

    for (const group of ['challenges', 'contributions']) {
      const games = doc[group];
      if (games === undefined) continue;
      if (!isRecord(games)) throw new Error(`${date}: invalid ${group}.`);
      for (const [key, puzzle] of Object.entries(games)) {
        addPuzzle(key, puzzle, group);
      }
    }

    for (const [key, puzzle] of Object.entries(doc)) {
      if (
        key !== 'id' &&
        key !== 'challenges' &&
        key !== 'contributions' &&
        isRecord(puzzle) &&
        Object.hasOwn(puzzle, 'number')
      ) {
        addPuzzle(key, puzzle, 'legacy root');
      }
    }
  }

  const legacyByCurrent = new Map([...RENAMED_GAMES].map(([old, current]) => [current, old]));
  for (const [game, entries] of incoming) {
    const former = legacyByCurrent.get(game);
    const legacy = former ? families.get(former) : undefined;
    const current = families.get(game);
    if (legacy && current) {
      warnings.push(
        `${game}: both current and legacy archive files exist; review the collision before merging.`,
      );
      continue;
    }
    const family = current ?? legacy ?? newFamily();
    if (family.blocked) continue;
    if (family.unnumbered && (!legacy || family.puzzles.size || family.files.size !== 1)) {
      warnings.push(`${game}: unnumbered archive needs review; no files changed for this game.`);
      continue;
    }
    const hasLegacyEntries =
      legacy?.puzzles.size ||
      (former && [...family.puzzles.values()].some(({ type }) => type && slug(type) === former));
    if (
      hasLegacyEntries &&
      ![...entries.values()].some((puzzle) => family.puzzles.has(puzzleIdentity(puzzle)))
    ) {
      warnings.push(`${game}: could not confirm continuity with ${former}; archive left unchanged.`);
      continue;
    }
    const puzzles = new Map(family.puzzles);
    const archivedDates = new Map([...puzzles.values()].map((puzzle) => [puzzle.id, puzzleIdentity(puzzle)]));
    let gameAdded = 0;
    let gameFilled = 0;
    let identityConflict = false;
    for (const [identity, puzzle] of entries) {
      const { number } = puzzle;
      const previous = puzzles.get(identity);
      if (archivedDates.has(puzzle.id) && archivedDates.get(puzzle.id) !== identity) {
        warnings.push(
          `${game} #${number}: date or numbering conflict on ${puzzle.id}; archive left unchanged.`,
        );
        identityConflict = true;
        break;
      }
      if (!previous) {
        puzzles.set(identity, puzzle);
        archivedDates.set(puzzle.id, identity);
        if (family.placeholders.has(number)) {
          gameFilled++;
          family.placeholders.delete(number);
        } else {
          gameAdded++;
        }
        continue;
      }
      // The stored type may differ after a verified rename; keep it on existing puzzles.
      const merged = mergeFields(previous, { ...puzzle, type: previous.type ?? puzzle.type });
      if (merged.conflicts.length) {
        warnings.push(`${game} #${number}: kept archive values for ${merged.conflicts.join(', ')}.`);
      }
      if (merged.filled) {
        puzzles.set(identity, { ...previous, ...merged.value });
        gameFilled++;
      }
    }
    if (identityConflict) continue;
    added += gameAdded;
    filled += gameFilled;

    const chunks = new Map<string, JsonRecord>();
    for (const name of family.files) {
      const batch = ARCHIVE_NAME.exec(name)?.[2] ?? '100';
      const destination = `daily-archive-${game}-${batch}.json`;
      if (legacy) renames.set(name, destination);
      chunks.set(destination, {});
    }
    const puzzlesByNumber = new Map<number, Puzzle[]>();
    for (const puzzle of puzzles.values()) {
      const entriesForNumber = puzzlesByNumber.get(puzzle.number) ?? [];
      entriesForNumber.push(puzzle);
      puzzlesByNumber.set(puzzle.number, entriesForNumber);
    }
    for (const [number, entriesForNumber] of puzzlesByNumber) {
      const batch = Math.max(100, Math.ceil(number / 100) * 100);
      const name = `daily-archive-${game}-${batch}.json`;
      const chunk = chunks.get(name) ?? {};
      entriesForNumber.sort((a, b) => a.id.localeCompare(b.id));
      entriesForNumber.forEach((puzzle, index) => {
        chunk[index === 0 ? number : `${number}-${puzzle.id}`] = puzzle;
      });
      chunks.set(name, chunk);
    }
    for (const number of family.placeholders) {
      if (puzzlesByNumber.has(number)) continue;
      const batch = Math.max(100, Math.ceil(number / 100) * 100);
      const name = `daily-archive-${game}-${batch}.json`;
      const chunk = chunks.get(name) ?? {};
      chunk[number] = {};
      chunks.set(name, chunk);
    }
    const oldNames = new Map([...renames].map(([old, destination]) => [destination, old]));
    for (const [name, chunk] of chunks) {
      if (!isEqual(originals.get(oldNames.get(name) ?? name), chunk)) {
        changes.set(name, {
          content: `${JSON.stringify(chunk, null, 2)}\n`,
          count: Object.values(chunk).filter(isPuzzle).length,
        });
      }
    }
  }
  return {
    added,
    filled,
    warnings,
    changes,
    renames,
    unchanged:
      originals.size - renames.size - [...changes.keys()].filter((name) => originals.has(name)).length,
  };
}
