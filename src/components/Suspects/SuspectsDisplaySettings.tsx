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
};

export function SuspectsDisplaySettings({ visibleFields, onChange }: SuspectsDisplaySettingsProps) {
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
            </Flex>
          ),
        },
      ]}
      size="small"
    />
  );
}
