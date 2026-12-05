import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { get, startCase, uniq } from 'lodash';
import {
  AGE_OPTIONS,
  ALIGNMENT_OPTIONS,
  BUILD_OPTIONS,
  DECK_OPTIONS,
  FEATURES_BY_GROUP,
  GENDER_OPTIONS,
  HEIGHT_OPTIONS,
  MBTI_OPTIONS,
  RACE_OPTIONS,
  ZODIAC_SIGN_OPTIONS,
} from './options';

export const ANALYTICS_FIELDS = [
  { id: 'id', label: 'ID', source: 'core' },
  { id: 'name.pt', label: 'Name (PT)', source: 'core' },
  { id: 'name.en', label: 'Name (EN)', source: 'core' },
  { id: 'persona.pt', label: 'Persona (PT)', source: 'core' },
  { id: 'persona.en', label: 'Persona (EN)', source: 'core' },
  { id: 'deck', label: 'Deck', source: 'core' },
  { id: 'gender', label: 'Gender', source: 'core' },
  { id: 'race', label: 'Race', source: 'core' },
  { id: 'age', label: 'Age', source: 'core' },
  { id: 'build', label: 'Build', source: 'core' },
  { id: 'height', label: 'Height', source: 'core' },
  { id: 'features', label: 'Features', source: 'core' },
  { id: 'labelTransform', label: 'Label transform', source: 'core' },
  { id: 'gbExclusive', label: 'GB exclusive', source: 'core' },
  { id: 'extendedInfo', label: 'Extended-info object', source: 'extended' },
  { id: 'prompt', label: 'Prompt', source: 'extended' },
  { id: 'description', label: 'Description', source: 'extended' },
  { id: 'animal', label: 'Animal', source: 'extended' },
  { id: 'occupation', label: 'Occupation', source: 'extended' },
  { id: 'ethnicity', label: 'Ethnicity', source: 'extended' },
  { id: 'mbti', label: 'MBTI', source: 'extended' },
  { id: 'zodiacSign', label: 'Zodiac sign', source: 'extended' },
  { id: 'alignment', label: 'Alignment', source: 'extended' },
  { id: 'tags', label: 'Tags', source: 'extended' },
] as const;

export type AnalyticsField = (typeof ANALYTICS_FIELDS)[number]['id'];
export type AnalyticsEntry = {
  core: SuspectCardData;
  extended: SuspectExtendedInfoData | undefined;
};
export type AnalyticsCategory = {
  key: string;
  label: string;
  count: number;
  percent: number | null;
};
export type AnalyticsDistribution = {
  categories: AnalyticsCategory[];
  total: number;
  multiValue: boolean;
  omitted: number;
};
export type AnalyticsNormalization = 'count' | 'row' | 'column';
type CategoryOption = { value: string; label: string };

export const MISSING_CATEGORY = 'missing';
const OTHER_CATEGORY = 'remainder';
const FEATURE_OPTIONS = FEATURES_BY_GROUP.flatMap((group) =>
  group.features.map((feature) => ({ value: feature.id, label: feature.label })),
);
const FIELD_OPTIONS: Partial<{ [Field in AnalyticsField]: readonly CategoryOption[] }> = {
  deck: DECK_OPTIONS,
  gender: GENDER_OPTIONS,
  race: RACE_OPTIONS,
  age: [...AGE_OPTIONS].sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true })),
  build: BUILD_OPTIONS,
  height: HEIGHT_OPTIONS,
  mbti: MBTI_OPTIONS.map((value) => ({ value, label: value })),
  zodiacSign: ZODIAC_SIGN_OPTIONS,
  alignment: ALIGNMENT_OPTIONS,
  features: FEATURE_OPTIONS,
};

export const CROSS_REFERENCE_FIELDS = ANALYTICS_FIELDS.filter(({ id }) =>
  [
    'gender',
    'race',
    'age',
    'build',
    'height',
    'features',
    'animal',
    'occupation',
    'ethnicity',
    'mbti',
    'zodiacSign',
    'alignment',
    'tags',
  ].includes(id),
);

export function createAnalyticsEntries(
  suspects: Dictionary<SuspectCardData>,
  extended: Dictionary<SuspectExtendedInfoData>,
): AnalyticsEntry[] {
  return Object.values(suspects).map((core) => ({ core, extended: extended[core.id] }));
}

export function readAnalyticsValue(entry: AnalyticsEntry, field: AnalyticsField): unknown {
  if (field === 'extendedInfo') return entry.extended;
  const definition = ANALYTICS_FIELDS.find(({ id }) => id === field);
  return get(definition?.source === 'core' ? entry.core : entry.extended, field);
}

export function hasAnalyticsValue(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasAnalyticsValue);
  return true;
}

export function percentage(count: number, total: number): number | null {
  return total ? (count / total) * 100 : null;
}

function normalizeCategory(value: string) {
  return value.trim().toLocaleLowerCase();
}

function categoryKey(value: string) {
  return `value:${normalizeCategory(value)}`;
}

function categoryLabel(field: AnalyticsField, value: string) {
  return (
    FIELD_OPTIONS[field]?.find((option) => normalizeCategory(option.value) === normalizeCategory(value))
      ?.label ?? value.trim()
  );
}

function categoryValues(entry: AnalyticsEntry, field: AnalyticsField): { key: string; label: string }[] {
  const raw = readAnalyticsValue(entry, field);
  const values = (Array.isArray(raw) ? raw : [raw]).filter(hasAnalyticsValue);
  const categories = new Map<string, { key: string; label: string }>();
  for (const value of values) {
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
    const text = String(value).trim();
    const key = categoryKey(text);
    categories.set(key, { key, label: categoryLabel(field, text) });
  }
  return categories.size ? [...categories.values()] : [{ key: MISSING_CATEGORY, label: 'Missing' }];
}

export function getDeckOptions(entries: AnalyticsEntry[]) {
  const distribution = getAnalyticsDistribution(entries, 'deck');
  return distribution.categories
    .filter((category) => category.count > 0 || category.key !== MISSING_CATEGORY)
    .map(({ key, label, count }) => ({
      value: key,
      label: `${label === 'Missing' && key === MISSING_CATEGORY ? 'Missing deck' : label} (${count})`,
    }));
}

export function selectAnalyticsDecks(entries: AnalyticsEntry[], decks: string[]) {
  if (!decks.length) return entries;
  return entries.filter((entry) => decks.includes(categoryValues(entry, 'deck')[0].key));
}

export function getAnalyticsCoverage(entries: AnalyticsEntry[]) {
  return ANALYTICS_FIELDS.map((field) => {
    const populated = entries.filter((entry) =>
      hasAnalyticsValue(readAnalyticsValue(entry, field.id)),
    ).length;
    return {
      ...field,
      optional: field.id === 'labelTransform' || field.id === 'gbExclusive',
      populated,
      missing: entries.length - populated,
      percent: percentage(populated, entries.length),
    };
  });
}

/** Counts profile memberships, not list occurrences; display limits never alter the denominator. */
export function getAnalyticsDistribution(
  entries: AnalyticsEntry[],
  field: AnalyticsField,
  limit?: number,
  observedOnly = false,
): AnalyticsDistribution {
  const multiValue = field === 'features' || field === 'tags';
  const counts = new Map<string, { key: string; label: string; count: number }>();
  const options = FIELD_OPTIONS[field];
  if (options && !multiValue) {
    for (const option of options) {
      counts.set(categoryKey(option.value), {
        key: categoryKey(option.value),
        label: option.label,
        count: 0,
      });
    }
  }
  for (const entry of entries) {
    for (const category of categoryValues(entry, field)) {
      const previous = counts.get(category.key);
      counts.set(category.key, { ...category, count: (previous?.count ?? 0) + 1 });
    }
  }
  let categories = [...counts.values()];
  if (observedOnly) categories = categories.filter(({ count }) => count > 0);
  if (!options || multiValue) {
    categories.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }
  const missing = categories.find((category) => category.key === MISSING_CATEGORY);
  categories = categories.filter((category) => category.key !== MISSING_CATEGORY);
  let omitted = 0;
  if (limit && categories.length > limit) {
    const ranked = [...categories].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    const keep = new Set(ranked.slice(0, limit).map(({ key }) => key));
    const remaining = categories.filter(({ key }) => !keep.has(key));
    categories = categories.filter(({ key }) => keep.has(key));
    omitted = remaining.length;
    if (!multiValue) {
      categories.push({
        key: OTHER_CATEGORY,
        label: 'Other values (combined)',
        count: remaining.reduce((sum, category) => sum + category.count, 0),
      });
    }
  }
  if (missing) categories.push(missing);
  return {
    categories: categories.map((category) => ({
      ...category,
      percent: percentage(category.count, entries.length),
    })),
    total: entries.length,
    multiValue,
    omitted,
  };
}

export function getCountDistribution(entries: AnalyticsEntry[], field: 'features' | 'tags') {
  const counts = new Map<number, number>();
  for (const entry of entries) {
    const values = categoryValues(entry, field).filter(({ key }) => key !== MISSING_CATEGORY);
    counts.set(values.length, (counts.get(values.length) ?? 0) + 1);
  }
  return {
    categories: [...counts.entries()]
      .sort(([a], [b]) => a - b)
      .map(([count, profiles]) => ({
        key: String(count),
        label: String(count),
        count: profiles,
        percent: percentage(profiles, entries.length),
      })),
    total: entries.length,
    multiValue: false,
    omitted: 0,
  };
}

export function getNameInitialDistribution(entries: AnalyticsEntry[], language: 'pt' | 'en') {
  const initials = entries.map((entry) => {
    const name = entry.core.name?.[language]?.trim();
    const initial = name
      ? [...name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')][0]?.toLocaleUpperCase()
      : '';
    return {
      ...entry,
      core: { ...entry.core, name: { ...entry.core.name, [language]: initial } },
    };
  });
  const distribution = getAnalyticsDistribution(initials, `name.${language}`);
  distribution.categories.sort((a, b) => {
    if (a.key === MISSING_CATEGORY) return 1;
    if (b.key === MISSING_CATEGORY) return -1;
    return a.label.localeCompare(b.label);
  });
  return distribution;
}

export function getMBTIDimensions(entries: AnalyticsEntry[]) {
  const valid = entries
    .map((entry) => entry.extended?.mbti?.trim().toUpperCase())
    .filter((value): value is string => !!value && /^[EI][NS][TF][JP]$/.test(value));
  return ['EI', 'SN', 'TF', 'JP'].map((pair, index) => {
    const position = index;
    return {
      label: ['Energy', 'Information', 'Decisions', 'Structure'][index],
      left: pair[0],
      right: pair[1],
      leftCount: valid.filter((value) => value[position] === pair[0]).length,
      rightCount: valid.filter((value) => value[position] === pair[1]).length,
      total: valid.length,
      excluded: entries.length - valid.length,
    };
  });
}

export function getFeatureGroups(entries: AnalyticsEntry[]) {
  const all = getAnalyticsDistribution(entries, 'features');
  return FEATURES_BY_GROUP.map((group) => ({
    title: group.title,
    distribution: {
      ...all,
      omitted: 0,
      categories: group.features.map((feature) => ({
        key: categoryKey(feature.id),
        label: feature.label,
        count: all.categories.find(({ key }) => key === categoryKey(feature.id))?.count ?? 0,
        percent: percentage(
          all.categories.find(({ key }) => key === categoryKey(feature.id))?.count ?? 0,
          entries.length,
        ),
      })),
    },
  }));
}

/** Cross-tabs count distinct profiles per cell and normalize before any axis truncation. */
export function getAnalyticsCrossReference(
  entries: AnalyticsEntry[],
  rowField: AnalyticsField,
  columnField: AnalyticsField,
  limit = 10,
) {
  const rows = getAnalyticsDistribution(entries, rowField, limit, true);
  const columns = getAnalyticsDistribution(entries, columnField, limit, true);
  const counts = new Map<string, Map<string, number>>();
  const rowKeys = new Set(rows.categories.map(({ key }) => key));
  const columnKeys = new Set(columns.categories.map(({ key }) => key));
  const displayKeys = (values: { key: string }[], keys: Set<string>, multiValue: boolean) =>
    uniq(
      values.flatMap(({ key }) => {
        if (keys.has(key)) return [key];
        return multiValue || !keys.has(OTHER_CATEGORY) ? [] : [OTHER_CATEGORY];
      }),
    );
  for (const entry of entries) {
    const entryRows = displayKeys(categoryValues(entry, rowField), rowKeys, rows.multiValue);
    const entryColumns = displayKeys(categoryValues(entry, columnField), columnKeys, columns.multiValue);
    for (const row of entryRows) {
      const rowCounts = counts.get(row) ?? new Map<string, number>();
      for (const column of entryColumns) {
        rowCounts.set(column, (rowCounts.get(column) ?? 0) + 1);
      }
      counts.set(row, rowCounts);
    }
  }
  return {
    rows,
    columns,
    cells: rows.categories.map((row) =>
      columns.categories.map((column) => {
        const count = counts.get(row.key)?.get(column.key) ?? 0;
        return {
          count,
          rowPercent: percentage(count, row.count),
          columnPercent: percentage(count, column.count),
        };
      }),
    ),
  };
}

export function analyticsFieldLabel(field: AnalyticsField) {
  return ANALYTICS_FIELDS.find(({ id }) => id === field)?.label ?? startCase(field);
}
