import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import {
  COPY_ONLY_FIELD_OPTIONS,
  DISPLAY_DATA_FIELDS,
  type SuspectCopyOnlyField,
  type SuspectDisplayField,
} from './SuspectsDisplaySettings';

type CopyableField = (typeof DISPLAY_DATA_FIELDS)[number]['value'] | SuspectCopyOnlyField;

const VALUE_GETTERS: Record<
  CopyableField,
  (suspect: SuspectCardData, extended?: SuspectExtendedInfoData) => string | number | boolean | undefined
> = {
  namePT: (suspect) => suspect.name?.pt,
  nameEN: (suspect) => suspect.name?.en,
  personaPT: (suspect) => suspect.persona?.pt,
  personaEN: (suspect) => suspect.persona?.en,
  gender: (suspect) => suspect.gender,
  age: (suspect) => suspect.age,
  race: (suspect) => suspect.race,
  build: (suspect) => suspect.build,
  height: (suspect) => suspect.height,
  animalType: (_, extended) => extended?.animal,
  features: (suspect) => suspect.features?.join(', '),
  tags: (_, extended) => extended?.tags?.length ?? 0,
  deck: (suspect) => suspect.deck,
  gbExclusive: (suspect) => !!suspect.gbExclusive,
  labelTransform: (suspect) => suspect.labelTransform,
  occupation: (_, extended) => extended?.occupation,
  ethnicity: (_, extended) => extended?.ethnicity,
  mbti: (_, extended) => extended?.mbti,
  zodiacSign: (_, extended) => extended?.zodiacSign,
  alignment: (_, extended) => extended?.alignment,
  tagList: (_, extended) => extended?.tags?.join(', '),
  description: (_, extended) => extended?.description,
  prompt: (_, extended) => extended?.prompt,
};

/** Keeps each value in a single spreadsheet cell. */
const toCell = (value: string | number | boolean | undefined) =>
  String(value ?? '')
    .replace(/[\t\r\n]+/g, ' ')
    .trim();

/**
 * Builds tab-separated text (with a header row) for the given suspects, in the given order.
 * Columns are the ID, then the visible display data fields, then the selected copy-only fields.
 * Presentation-only display fields (indicators, warnings, buttons) are ignored.
 */
export function prepareSuspectsForClipboard(
  suspects: SuspectCardData[],
  extendedInfo: Dictionary<SuspectExtendedInfoData>,
  visibleFields: SuspectDisplayField[],
  copyOnlyFields: SuspectCopyOnlyField[],
): string {
  const fields: { value: CopyableField; label: string }[] = [
    ...DISPLAY_DATA_FIELDS.filter(({ value }) => visibleFields.includes(value)),
    ...COPY_ONLY_FIELD_OPTIONS.filter(({ value }) => copyOnlyFields.includes(value)),
  ];
  const header = ['ID', ...fields.map(({ label }) => label)].join('\t');
  const rows = suspects.map((suspect) =>
    [
      toCell(suspect.id),
      ...fields.map(({ value }) => toCell(VALUE_GETTERS[value](suspect, extendedInfo[suspect.id]))),
    ].join('\t'),
  );

  return [header, ...rows].join('\n');
}
