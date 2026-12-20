import { App, Button, Checkbox, Collapse, Flex, Typography } from 'antd';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'TD_ADMIN_SUSPECTS_DISPLAY_FIELDS';

const FIELD_OPTIONS = [
  { value: 'namePT', label: 'Name (PT)' },
  { value: 'nameEN', label: 'Name (EN)' },
  { value: 'personaPT', label: 'Persona (PT)' },
  { value: 'personaEN', label: 'Persona (EN)' },
  { value: 'gender', label: 'Gender' },
  { value: 'age', label: 'Age' },
  { value: 'race', label: 'Race' },
  { value: 'build', label: 'Build' },
  { value: 'height', label: 'Height' },
  { value: 'animalType', label: 'Animal' },
  { value: 'features', label: 'Features' },
  { value: 'tags', label: 'Tag count' },
  { value: 'animal', label: 'Animal indicator' },
  { value: 'warnings', label: 'Missing-data warnings' },
  { value: 'copy', label: 'Copy button' },
  { value: 'edit', label: 'Edit button' },
] as const;

export type SuspectDisplayField = (typeof FIELD_OPTIONS)[number]['value'];
const DEFAULT_FIELDS = FIELD_OPTIONS.map(({ value }) => value);

/** Display fields that only affect presentation and therefore have no data to copy. */
const PRESENTATION_ONLY_FIELDS = ['animal', 'warnings', 'copy', 'edit'] as const;
type SuspectDisplayDataField = Exclude<SuspectDisplayField, (typeof PRESENTATION_ONLY_FIELDS)[number]>;

/** Displayed data fields, in display order, as copied by Copy data. */
export const DISPLAY_DATA_FIELDS = FIELD_OPTIONS.filter(
  (option): option is Extract<(typeof FIELD_OPTIONS)[number], { value: SuspectDisplayDataField }> =>
    !(PRESENTATION_ONLY_FIELDS as readonly string[]).includes(option.value),
);

const COPY_STORAGE_KEY = 'TD_ADMIN_SUSPECTS_COPY_FIELDS';

/** Stored suspect data that is never shown in the listing but can be included in Copy data. */
export const COPY_ONLY_FIELD_OPTIONS = [
  { value: 'deck', label: 'Deck' },
  { value: 'gbExclusive', label: 'GB exclusive' },
  { value: 'labelTransform', label: 'Label transform' },
  { value: 'occupation', label: 'Occupation' },
  { value: 'ethnicity', label: 'Ethnicity' },
  { value: 'mbti', label: 'MBTI' },
  { value: 'zodiacSign', label: 'Zodiac sign' },
  { value: 'alignment', label: 'Alignment' },
  { value: 'tagList', label: 'Tags' },
  { value: 'description', label: 'Description' },
  { value: 'prompt', label: 'Prompt' },
] as const;

export type SuspectCopyOnlyField = (typeof COPY_ONLY_FIELD_OPTIONS)[number]['value'];

function isCopyOnlyFields(value: unknown): value is SuspectCopyOnlyField[] {
  return (
    Array.isArray(value) &&
    value.every((field) => COPY_ONLY_FIELD_OPTIONS.some(({ value: option }) => field === option))
  );
}

/**
 * Remembers which copy-only fields are included in Copy data. None are selected by default.
 */
export function useSuspectsCopyOnlyFields() {
  const { message } = App.useApp();
  const [copyOnlyFields, setCopyOnlyFields] = useState<SuspectCopyOnlyField[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(COPY_STORAGE_KEY);
      if (saved === null) return;
      const parsed: unknown = JSON.parse(saved);
      if (!isCopyOnlyFields(parsed)) throw new Error('Invalid copy fields');
      setCopyOnlyFields(parsed);
    } catch (error) {
      void message.warning(
        `Could not load copy data preferences; none selected. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }, [message]);

  const updateCopyOnlyFields = (fields: SuspectCopyOnlyField[]) => {
    setCopyOnlyFields(fields);
    try {
      localStorage.setItem(COPY_STORAGE_KEY, JSON.stringify(fields));
    } catch (error) {
      void message.error(
        `Copy data preferences apply to this visit but could not be saved. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  return { copyOnlyFields, updateCopyOnlyFields };
}

function isDisplayFields(value: unknown): value is SuspectDisplayField[] {
  return (
    Array.isArray(value) &&
    value.every((field) => FIELD_OPTIONS.some(({ value: option }) => field === option))
  );
}

export function useSuspectsDisplayFields() {
  const { message } = App.useApp();
  const [visibleFields, setVisibleFields] = useState<SuspectDisplayField[]>(DEFAULT_FIELDS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === null) return;
      const parsed: unknown = JSON.parse(saved);
      if (isDisplayFields(parsed)) {
        // Previously, copy and edit were always visible and absent from saved preferences.
        setVisibleFields([...new Set<SuspectDisplayField>([...parsed, 'copy', 'edit'])]);
      } else if (
        typeof parsed === 'object' &&
        parsed !== null &&
        'version' in parsed &&
        parsed.version === 2 &&
        'fields' in parsed &&
        isDisplayFields(parsed.fields)
      ) {
        setVisibleFields(parsed.fields);
      } else {
        throw new Error('Invalid display fields');
      }
    } catch (error) {
      void message.warning(
        `Could not load display preferences; showing defaults. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }, [message]);

  const updateFields = (fields: SuspectDisplayField[]) => {
    setVisibleFields(fields);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, fields }));
    } catch (error) {
      void message.error(
        `Display preferences apply to this visit but could not be saved. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  return { visibleFields, updateFields };
}

type SuspectsDisplaySettingsProps = {
  /** Optional listing details currently shown. Picture and ID are never optional. */
  visibleFields: SuspectDisplayField[];
  /** Updates presentation preferences without editing suspect data. */
  onChange: (fields: SuspectDisplayField[]) => void;
  /** Extra fields included only in Copy data. */
  copyOnlyFields: SuspectCopyOnlyField[];
  /** Updates the extra Copy data fields without affecting the listing. */
  onCopyOnlyFieldsChange: (fields: SuspectCopyOnlyField[]) => void;
};

export function SuspectsDisplaySettings({
  visibleFields,
  onChange,
  copyOnlyFields,
  onCopyOnlyFieldsChange,
}: SuspectsDisplaySettingsProps) {
  return (
    <Collapse
      items={[
        {
          key: 'display',
          label: 'Display fields',
          children: (
            <Flex
              gap={12}
              vertical
            >
              <Typography.Text type="secondary">
                Picture and ID are always visible. Choose card details and their matching table columns.
                Persona, tag count, animal indicators, and warnings apply to cards only. Copy and Edit can be
                hidden independently; quick-edit controls stay available.
              </Typography.Text>
              <Checkbox.Group
                aria-label="Visible suspect fields"
                onChange={onChange}
                options={FIELD_OPTIONS.map((option) => ({ ...option }))}
                style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}
                value={visibleFields}
              />
              <Flex
                gap={8}
                wrap
              >
                <Button
                  disabled={visibleFields.length === 0}
                  onClick={() => onChange([])}
                  size="small"
                >
                  Clear all
                </Button>
                <Button
                  onClick={() => onChange([...DEFAULT_FIELDS])}
                  size="small"
                >
                  Reset to defaults
                </Button>
              </Flex>
              <Typography.Text strong>Copy data only</Typography.Text>
              <Typography.Text type="secondary">
                Copy data includes the ID and the selected data fields above for the filtered suspects. Add
                fields that are not shown in the listing here.
              </Typography.Text>
              <Checkbox.Group
                aria-label="Copy-only suspect fields"
                onChange={onCopyOnlyFieldsChange}
                options={COPY_ONLY_FIELD_OPTIONS.map((option) => ({ ...option }))}
                style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}
                value={copyOnlyFields}
              />
            </Flex>
          ),
        },
      ]}
      size="small"
    />
  );
}
