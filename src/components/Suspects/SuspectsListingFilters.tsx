import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { stringRemoveAccents } from '@utils/string';
import { Button, Collapse, Flex, Input, Select, Typography } from 'antd';
import { get, uniq } from 'lodash';

const FIELDS = [
  { value: 'id', label: 'ID', kind: 'text' },
  { value: 'name.pt', label: 'Name (PT)', kind: 'text' },
  { value: 'name.en', label: 'Name (EN)', kind: 'text' },
  { value: 'persona.pt', label: 'Persona (PT)', kind: 'text' },
  { value: 'persona.en', label: 'Persona (EN)', kind: 'text' },
  { value: 'deck', label: 'Deck', kind: 'choice' },
  { value: 'gender', label: 'Gender', kind: 'choice' },
  { value: 'age', label: 'Age', kind: 'choice' },
  { value: 'race', label: 'Race', kind: 'choice' },
  { value: 'build', label: 'Build', kind: 'choice' },
  { value: 'height', label: 'Height', kind: 'choice' },
  { value: 'features', label: 'Features', kind: 'list' },
  { value: 'labelTransform', label: 'Label transform', kind: 'text' },
  { value: 'gbExclusive', label: 'GB exclusive', kind: 'boolean' },
  { value: 'extendedInfo', label: 'Extended-info object', kind: 'object' },
  { value: 'prompt', label: 'Prompt', kind: 'text' },
  { value: 'description', label: 'Description', kind: 'text' },
  { value: 'animal', label: 'Animal', kind: 'text' },
  { value: 'occupation', label: 'Occupation', kind: 'text' },
  { value: 'ethnicity', label: 'Ethnicity', kind: 'text' },
  { value: 'mbti', label: 'MBTI', kind: 'choice' },
  { value: 'zodiacSign', label: 'Zodiac sign', kind: 'choice' },
  { value: 'alignment', label: 'Alignment', kind: 'choice' },
  { value: 'tags', label: 'Tags', kind: 'list' },
] as const;

const OPERATORS = [
  { value: 'missing', label: 'Is missing' },
  { value: 'present', label: 'Has a value' },
  { value: 'equals', label: 'Is' },
  { value: 'notEquals', label: 'Is not' },
  { value: 'contains', label: 'Includes' },
  { value: 'notContains', label: 'Does not include' },
] as const;

type SuspectFilterField = (typeof FIELDS)[number]['value'];
type SuspectFilterOperator = (typeof OPERATORS)[number]['value'];

type SuspectFilterRule = {
  id: string;
  field?: SuspectFilterField;
  operator: SuspectFilterOperator;
  value: string;
};

export type SuspectFilters = {
  match: 'all' | 'any';
  rules: SuspectFilterRule[];
};

function isFilterRule(value: unknown): value is SuspectFilterRule {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('id' in value) ||
    typeof value.id !== 'string' ||
    !value.id.trim() ||
    !('operator' in value) ||
    !('value' in value) ||
    typeof value.value !== 'string'
  )
    return false;
  const field = 'field' in value ? value.field : undefined;
  const definition = FIELDS.find((option) => option.value === field);
  return (
    (field === undefined || definition !== undefined) &&
    getOperators(definition?.kind).some((option) => option.value === value.operator)
  );
}

export function parseSuspectFilters(raw: string | null): SuspectFilters {
  if (raw === null) return { match: 'all', rules: [] };
  const value: unknown = JSON.parse(raw);
  if (
    typeof value !== 'object' ||
    value === null ||
    !('match' in value) ||
    (value.match !== 'all' && value.match !== 'any') ||
    !('rules' in value) ||
    !Array.isArray(value.rules) ||
    !value.rules.every(isFilterRule) ||
    new Set(value.rules.map((rule) => rule.id)).size !== value.rules.length
  ) {
    throw new Error('Invalid suspect filter rules.');
  }
  return { match: value.match, rules: value.rules };
}

type ActiveRule = SuspectFilterRule & { field: SuspectFilterField };

function requiresValue(operator: SuspectFilterOperator) {
  return operator !== 'missing' && operator !== 'present';
}

function isCompleteRule(rule: SuspectFilterRule): rule is ActiveRule {
  return rule.field !== undefined && (!requiresValue(rule.operator) || rule.value.trim() !== '');
}

function normalize(value: string) {
  return stringRemoveAccents(value.trim()).toLowerCase();
}

function readValue(
  suspect: SuspectCardData,
  extendedInfo: SuspectExtendedInfoData | undefined,
  field: SuspectFilterField,
): unknown {
  if (field === 'extendedInfo') return extendedInfo;
  return get(suspect, field) ?? get(extendedInfo, field);
}

function matchesRule(value: unknown, rule: ActiveRule) {
  const missing =
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0);
  const expected = normalize(rule.value);
  const comparable =
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? normalize(String(value))
      : undefined;
  const equal = comparable !== undefined && comparable === expected;
  const includes = Array.isArray(value)
    ? value.some((item) => typeof item === 'string' && normalize(item) === expected)
    : (comparable?.includes(expected) ?? false);

  switch (rule.operator) {
    case 'missing':
      return missing;
    case 'present':
      return !missing;
    case 'equals':
      return equal;
    case 'notEquals':
      return !equal;
    case 'contains':
      return includes;
    case 'notContains':
      return !includes;
  }
}

/**
 * Filters raw core/extended records without creating defaults or changing source data.
 * Incomplete rules do not participate, including when matching any rule.
 */
export function applySuspectFilters(
  suspects: SuspectCardData[],
  extendedInfo: Dictionary<SuspectExtendedInfoData>,
  settings: SuspectFilters,
) {
  const rules = settings.rules.filter(isCompleteRule);
  if (!rules.length) return { entries: suspects, activeCount: 0 };
  const entries = suspects.filter((suspect) => {
    const matches = (rule: ActiveRule) =>
      matchesRule(readValue(suspect, extendedInfo[suspect.id], rule.field), rule);
    return settings.match === 'all' ? rules.every(matches) : rules.some(matches);
  });
  return { entries, activeCount: rules.length };
}

function getOperators(kind: (typeof FIELDS)[number]['kind'] | undefined) {
  return OPERATORS.filter(({ value }) => {
    if (!requiresValue(value)) return true;
    if (kind === 'object' || kind === undefined) return false;
    if (kind === 'text') return true;
    return kind === 'list'
      ? value === 'contains' || value === 'notContains'
      : value === 'equals' || value === 'notEquals';
  });
}

function getValueOptions(
  suspects: SuspectCardData[],
  extendedInfo: Dictionary<SuspectExtendedInfoData>,
  field: SuspectFilterField,
) {
  if (field === 'gbExclusive') {
    return [
      { value: 'true', label: 'Yes' },
      { value: 'false', label: 'No' },
    ];
  }
  const values = suspects.flatMap((suspect) => {
    const value = readValue(suspect, extendedInfo[suspect.id], field);
    if (Array.isArray(value)) {
      return value.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
    }
    return typeof value === 'string' && value.trim() !== '' ? [value] : [];
  });
  return uniq(values)
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: value }));
}

type SuspectsListingFiltersProps = {
  /** All suspects, so available choices do not shrink with the filtered results. */
  suspects: SuspectCardData[];
  /** Raw extended info; absent objects must remain distinguishable from blank objects. */
  extendedInfo: Dictionary<SuspectExtendedInfoData>;
  /** Listing-only filter rules and their matching mode. */
  value: SuspectFilters;
  /** Changes filtering without editing suspect data or affecting bulk operations. */
  onChange: (value: SuspectFilters) => void;
};

export function SuspectsListingFilters({
  suspects,
  extendedInfo,
  value,
  onChange,
}: SuspectsListingFiltersProps) {
  const activeCount = value.rules.filter(isCompleteRule).length;
  const updateRule = (id: string, patch: Partial<SuspectFilterRule>) =>
    onChange({
      ...value,
      rules: value.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
    });

  return (
    <Collapse
      items={[
        {
          key: 'filters',
          label: activeCount ? `Filters (${activeCount})` : 'Filters',
          children: (
            <Flex
              gap={12}
              vertical
            >
              <Typography.Text type="secondary">
                Filter Cards and Table without changing exports or bulk inference. Blank text and empty lists
                count as missing. Incomplete rules are ignored. Text matching ignores case and accents;
                negative conditions also include missing values.
              </Typography.Text>
              <Select<SuspectFilters['match']>
                aria-label="Filter matching"
                onChange={(match) => onChange({ ...value, match })}
                options={[
                  { value: 'all', label: 'Match all (AND)' },
                  { value: 'any', label: 'Match any (OR)' },
                ]}
                size="small"
                style={{ width: 180, maxWidth: '100%' }}
                value={value.match}
              />
              {value.rules.map((rule, index) => {
                const field = FIELDS.find((field) => field.value === rule.field);
                return (
                  <Flex
                    align="center"
                    gap={8}
                    key={rule.id}
                    wrap
                  >
                    <Select<SuspectFilterField>
                      allowClear
                      aria-label={`Filter field ${index + 1}`}
                      onChange={(field) => updateRule(rule.id, { field, operator: 'missing', value: '' })}
                      optionFilterProp="label"
                      options={FIELDS.map(({ value, label }) => ({ value, label }))}
                      placeholder="Choose a field"
                      showSearch
                      size="small"
                      style={{ flex: '1 1 180px', minWidth: 0 }}
                      value={rule.field}
                    />
                    <Select<SuspectFilterOperator>
                      aria-label={`Filter condition ${index + 1}`}
                      disabled={!field}
                      onChange={(operator) => updateRule(rule.id, { operator, value: '' })}
                      options={getOperators(field?.kind)}
                      size="small"
                      style={{ flex: '1 1 160px', minWidth: 0 }}
                      value={rule.operator}
                    />
                    {field &&
                      requiresValue(rule.operator) &&
                      (field.kind === 'text' ? (
                        <Input
                          aria-label={`Filter value ${index + 1}`}
                          onChange={(event) => updateRule(rule.id, { value: event.target.value })}
                          placeholder="Enter a value"
                          size="small"
                          style={{ flex: '2 1 180px', minWidth: 0 }}
                          value={rule.value}
                        />
                      ) : (
                        <Select
                          allowClear
                          aria-label={`Filter value ${index + 1}`}
                          onChange={(selected: string | undefined) =>
                            updateRule(rule.id, { value: selected ?? '' })
                          }
                          options={getValueOptions(suspects, extendedInfo, field.value)}
                          placeholder="Choose a value"
                          showSearch
                          size="small"
                          style={{ flex: '2 1 180px', minWidth: 0 }}
                          value={rule.value || undefined}
                        />
                      ))}
                    <Button
                      aria-label={`Remove filter ${index + 1}`}
                      icon={<DeleteOutlined />}
                      onClick={() =>
                        onChange({ ...value, rules: value.rules.filter(({ id }) => id !== rule.id) })
                      }
                      size="small"
                    >
                      Remove
                    </Button>
                  </Flex>
                );
              })}
              <Flex
                gap={8}
                wrap
              >
                <Button
                  icon={<PlusOutlined />}
                  onClick={() =>
                    onChange({
                      ...value,
                      rules: [...value.rules, { id: crypto.randomUUID(), operator: 'missing', value: '' }],
                    })
                  }
                  size="small"
                >
                  Add filter
                </Button>
                <Button
                  disabled={!value.rules.length}
                  onClick={() => onChange({ match: 'all', rules: [] })}
                  size="small"
                >
                  Clear filters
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
