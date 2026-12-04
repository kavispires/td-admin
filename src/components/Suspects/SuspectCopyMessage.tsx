import { CopyOutlined } from '@ant-design/icons';
import { useCopyToClipboardFunction } from '@hooks/useCopyToClipboardFunction';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { Alert, App, Button, Flex, Input, Select, Tooltip, Typography } from 'antd';
import { get } from 'lodash';
import { useEffect, useState } from 'react';

const STORAGE_KEY = 'TD_ADMIN_SUSPECTS_COPY_MESSAGE';
const DEFAULT_MESSAGE =
  "Make this person as if they were clearly Roger the alien from American Dad in one of his disguises, keep the Polaroid frame and aspect ratio at 2:3. It's a <name.pt>, <age>, with the features <features> and animal: <animal>";

const COPY_FIELDS = [
  'id',
  'name.pt',
  'name.en',
  'persona.pt',
  'persona.en',
  'deck',
  'gender',
  'race',
  'age',
  'build',
  'height',
  'features',
  'labelTransform',
  'gbExclusive',
  'prompt',
  'description',
  'animal',
  'occupation',
  'mbti',
  'zodiacSign',
  'alignment',
  'sexualOrientation',
  'ethnicity',
  'economicClass',
  'educationLevel',
  'tags',
];

/**
 * Resolves only supported placeholders in one pass so values containing brackets
 * remain literal. Missing values and unknown placeholders are reported separately.
 */
export function formatSuspectCopyMessage(
  template: string,
  suspect: SuspectCardData,
  extendedInfo?: SuspectExtendedInfoData,
) {
  const missingFields = new Set<string>();
  const unknownFields = new Set<string>();
  const text = template.replace(/<([^<>]+)>/g, (placeholder: string, rawField: string) => {
    const field = rawField.trim();
    if (!COPY_FIELDS.includes(field)) {
      unknownFields.add(field);
      return placeholder;
    }

    const value: unknown = get(suspect, field) ?? get(extendedInfo, field);
    if (Array.isArray(value) && value.length > 0) return value.join(', ');
    if (typeof value === 'boolean' || typeof value === 'number') return String(value);
    if (typeof value === 'string' && value.trim()) return value;
    missingFields.add(field);
    return '';
  });

  return { text, missingFields: [...missingFields], unknownFields: [...unknownFields] };
}

export function useSuspectCopyMessage() {
  const { message } = App.useApp();
  const [template, setTemplate] = useState(DEFAULT_MESSAGE);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) setTemplate(saved);
    } catch (error) {
      void message.warning(
        `Could not load the copy message; using the default. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }, [message]);

  const updateTemplate = (value: string) => {
    setTemplate(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      void message.error(
        `The copy message applies to this visit but could not be saved. ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  return { template, updateTemplate };
}

type SuspectCopyMessageEditorProps = {
  /** Shared message used by every suspect's copy action. */
  template: string;
  /** Updates only the browser's copy-message preference. */
  onChange: (value: string) => void;
  /** Suspect used to demonstrate the resolved message. */
  previewSuspect?: SuspectCardData;
  /** Extended information for the preview suspect, when available. */
  previewExtendedInfo?: SuspectExtendedInfoData;
};

export function SuspectCopyMessageEditor({
  template,
  onChange,
  previewSuspect,
  previewExtendedInfo,
}: SuspectCopyMessageEditorProps) {
  const preview = previewSuspect
    ? formatSuspectCopyMessage(template, previewSuspect, previewExtendedInfo)
    : undefined;

  return (
    <Flex
      className="suspects-listing__copy-message"
      gap={8}
      vertical
    >
      <Typography.Text strong>Shared copy message</Typography.Text>
      <Typography.Text type="secondary">
        Use placeholders such as {'<name.pt>'}, {'<age>'}, {'<features>'}, and {'<animal>'}. The same message
        applies to every suspect, including fields hidden from the listing. Lists are separated by commas.
        Missing values are left blank with a warning when copying.
      </Typography.Text>
      <Input.TextArea
        aria-label="Shared copy message"
        autoSize={{ minRows: 3, maxRows: 8 }}
        onChange={(event) => onChange(event.target.value)}
        value={template}
      />
      <Select
        aria-label="Insert message placeholder"
        onChange={(field: string) => onChange(`${template}<${field}>`)}
        options={COPY_FIELDS.map((field) => ({ value: field, label: `<${field}>` }))}
        placeholder="Insert a placeholder at the end"
        showSearch
        style={{ width: 280, maxWidth: '100%' }}
        value={undefined}
      />
      {!template.trim() && (
        <Alert
          title="Enter a message before copying."
          type="warning"
        />
      )}
      {!!preview?.unknownFields.length && (
        <Alert
          title={`Unknown placeholders: ${preview.unknownFields.join(', ')}. Correct them before copying.`}
          type="error"
        />
      )}
      {!!preview?.missingFields.length && (
        <Alert
          title={`Blank values in this preview: ${preview.missingFields.join(', ')}`}
          type="warning"
        />
      )}
      {preview && (
        <>
          <Typography.Text type="secondary">Preview ({previewSuspect?.id})</Typography.Text>
          <Input.TextArea
            aria-label="Copy message preview"
            autoSize={{ minRows: 2, maxRows: 6 }}
            readOnly
            value={preview.text}
          />
        </>
      )}
    </Flex>
  );
}

type SuspectCopyMessageButtonProps = {
  /** Shared message, independent of which fields are displayed. */
  template: string;
  /** Suspect whose data replaces the message placeholders. */
  suspect: SuspectCardData;
  /** Extended information for this suspect, when available. */
  extendedInfo?: SuspectExtendedInfoData;
};

export function SuspectCopyMessageButton({ template, suspect, extendedInfo }: SuspectCopyMessageButtonProps) {
  const copyToClipboard = useCopyToClipboardFunction();
  const { message } = App.useApp();

  const handleCopy = () => {
    const result = formatSuspectCopyMessage(template, suspect, extendedInfo);
    if (result.unknownFields.length) {
      void message.error(`Unknown placeholders: ${result.unknownFields.join(', ')}`);
      return;
    }
    if (!result.text.trim()) {
      void message.error('The resolved copy message is empty. Edit the shared copy message first.');
      return;
    }
    if (result.missingFields.length) {
      void message.warning(`${suspect.id}: missing values left blank: ${result.missingFields.join(', ')}`);
    }
    copyToClipboard(result.text);
  };

  return (
    <Tooltip title="Copy message">
      <Button
        aria-label={`Copy message for ${suspect.id}`}
        block
        icon={<CopyOutlined />}
        onClick={handleCopy}
        size="small"
      >
        Copy
      </Button>
    </Tooltip>
  );
}
