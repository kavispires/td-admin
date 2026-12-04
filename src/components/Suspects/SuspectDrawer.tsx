import { CloudSyncOutlined, CodeOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { useQueryParams } from '@hooks/useQueryParams';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import {
  Button,
  Drawer,
  Flex,
  Input,
  type InputProps,
  Modal,
  Radio,
  type RadioGroupProps,
  Segmented,
  Select,
  type SelectProps,
  Switch,
  Tooltip,
  Typography,
} from 'antd';
import { cloneDeep, set } from 'lodash';
import { type ReactNode, useEffect, useState } from 'react';
import { AddDataModal } from './AddDataModal';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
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
import { DescriptionPromptButton } from './PromptBuilder';
import { SuspectImageCard } from './SuspectImageCard';
import { useInferFieldsFromTestimonies } from './useInferFieldsFromTestimonies';

type SuspectDrawerProps = {
  suspects: Dictionary<SuspectCardData>;
  suspectsExtendedInfos: Dictionary<SuspectExtendedInfoData>;
  addSuspectEntryToUpdate: UseResourceFirestoreDataReturnType<SuspectCardData>['addEntryToUpdate'];
  addExtendedInfoEntryToUpdate: UseResourceFirestoreDataReturnType<SuspectExtendedInfoData>['addEntryToUpdate'];
  personalityOptions: string[];
};

export function SuspectDrawer({
  suspects,
  suspectsExtendedInfos,
  addSuspectEntryToUpdate,
  addExtendedInfoEntryToUpdate,
  personalityOptions,
}: SuspectDrawerProps) {
  const { removeParam, queryParams, addParam } = useQueryParams();
  const [jsonOpen, setJsonOpen] = useState(false);
  const suspectId = queryParams.get('suspectId');
  const drawerTab = queryParams.get('drawerTab') || 'Basic';
  const suspect = suspects[suspectId ?? ''];

  const updateSuspectKeyValue = (suspectId: string, key: keyof SuspectCardData | string, value: unknown) => {
    const suspect = suspects[suspectId];
    if (!suspect) return;

    if (suspect[key as keyof SuspectCardData] === value) return;

    addSuspectEntryToUpdate(suspectId, {
      ...suspect,
      [key]: value,
    });
  };

  const updateExtendedKeyValue = (
    suspectId: string,
    key: keyof SuspectExtendedInfoData | string,
    value: unknown,
  ) => {
    const suspectExtendedInfo = suspectsExtendedInfos[suspectId] ?? createSuspectExtendedInfo(suspectId);

    if (suspectExtendedInfo[key as keyof SuspectExtendedInfoData] === value) return;

    addExtendedInfoEntryToUpdate(suspectId, {
      ...suspectExtendedInfo,
      [key]: value,
    });
  };

  if (!suspect) return null;
  const existingExtendedInfo = suspectsExtendedInfos[suspect.id];
  const suspectExtendedInfo = existingExtendedInfo ?? createSuspectExtendedInfo(suspect.id);

  return (
    <Drawer
      extra={
        <Tooltip title="View suspect JSON">
          <Button
            aria-label="View suspect JSON"
            icon={<CodeOutlined />}
            onClick={() => setJsonOpen(true)}
            size="small"
          />
        </Tooltip>
      }
      footer={<Footer />}
      onClose={() => removeParam('suspectId')}
      open={!!suspect}
      placement="right"
      size={400}
      title={`${suspect.name.pt} (${suspect.id})`}
    >
      <div className="suspect__drawer">
        <div
          className="grid"
          style={{ gridTemplateColumns: '1fr 1.25fr', height: '100%', overflowY: 'auto' }}
        >
          <div>
            <div style={{ top: 64, position: 'fixed' }}>
              <SuspectImageCard
                cardId={suspect.id}
                cardWidth={100}
              />
            </div>
          </div>

          <Flex
            gap={4}
            vertical
          >
            <Segmented
              onChange={(value) => addParam('drawerTab', value)}
              options={['Basic', 'Features', 'Extended']}
              value={drawerTab}
            />
            <TextField
              defaultValue={suspect.name.pt}
              label="Name in PT"
              prefix={<span>🇧🇷</span>}
              suspect={suspect}
              suspectId={suspect.id}
              updater={addSuspectEntryToUpdate}
              valueKey="name.pt"
            />

            <TextField
              defaultValue={suspect.name.en}
              label="Name in EN"
              prefix={<span>🇺🇸</span>}
              suspect={suspect}
              suspectId={suspect.id}
              updater={addSuspectEntryToUpdate}
              valueKey="name.en"
            />

            <Flex gap={6}>
              <Select
                onChange={(value) => updateSuspectKeyValue(suspect.id, 'age', value)}
                options={AGE_OPTIONS}
                placeholder="Select Age"
                style={{ width: '50%' }}
                value={suspect.age}
              />
              <Select
                onChange={(value) => updateSuspectKeyValue(suspect.id, 'deck', value)}
                options={DECK_OPTIONS}
                placeholder="Select Deck"
                style={{ width: '50%' }}
                value={suspect.deck}
              />
            </Flex>

            <Flex
              gap={4}
              vertical
            >
              <TextField
                defaultValue={suspect.persona?.pt || ''}
                label="Persona in PT"
                prefix={<span>🇧🇷</span>}
                suspect={suspect}
                suspectId={suspect.id}
                updater={addSuspectEntryToUpdate}
                valueKey="persona.pt"
              />

              <TextField
                defaultValue={suspect.persona?.en || ''}
                label="Persona in EN"
                prefix={<span>🇺🇸</span>}
                suspect={suspect}
                suspectId={suspect.id}
                updater={addSuspectEntryToUpdate}
                valueKey="persona.en"
              />
            </Flex>
          </Flex>
        </div>
        {drawerTab === 'Basic' && (
          <SuspectBasicInfo
            key={suspectId}
            suspect={suspect}
            updateSuspectKeyValue={updateSuspectKeyValue}
          />
        )}

        {drawerTab === 'Features' && (
          <SuspectFeatures
            addEntryToUpdate={addSuspectEntryToUpdate}
            key={suspectId}
            suspect={suspect}
          />
        )}

        {drawerTab === 'Extended' && (
          <SuspectExtendedInfoForm
            addExtendedInfoEntryToUpdate={addExtendedInfoEntryToUpdate}
            key={suspectId}
            personalityOptions={personalityOptions}
            suspect={suspect}
            suspectExtendedInfo={suspectExtendedInfo}
            updateExtendedKeyValue={updateExtendedKeyValue}
          />
        )}
      </div>
      <Modal
        destroyOnHidden
        footer={null}
        onCancel={() => setJsonOpen(false)}
        open={jsonOpen}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
        title={`Suspect JSON (${suspect.id})`}
        width={800}
      >
        <Flex
          gap={12}
          vertical
        >
          <Typography.Title level={5}>Suspect</Typography.Title>
          <Input.TextArea
            aria-label="Suspect JSON"
            readOnly
            rows={12}
            style={{ fontFamily: 'monospace' }}
            value={JSON.stringify(suspect, null, 2)}
          />
          <Typography.Title level={5}>SuspectExtendedInfo</Typography.Title>
          {!existingExtendedInfo && (
            <Typography.Text type="secondary">
              No extended-info entry exists for this suspect.
            </Typography.Text>
          )}
          <Input.TextArea
            aria-label="SuspectExtendedInfo JSON"
            readOnly
            rows={12}
            style={{ fontFamily: 'monospace' }}
            value={JSON.stringify(existingExtendedInfo ?? null, null, 2)}
          />
        </Flex>
      </Modal>
    </Drawer>
  );
}

function Footer() {
  const { queryParams, addParam } = useQueryParams();
  const suspectId = queryParams.get('suspectId') ?? '';

  const onNextSuspect = () => {
    const num = Number(suspectId?.split('-')[1]) ?? 0;

    if (num) {
      addParam('suspectId', `us-${(num + 1).toString().padStart(3, '0')}`);
    }
  };

  const onPreviousSuspect = () => {
    const num = Number(suspectId?.split('-')[1]) ?? 0;

    if (num && num > 1) {
      addParam('suspectId', `us-${(num - 1).toString().padStart(3, '0')}`);
    }
  };

  return (
    <Flex
      gap={8}
      justify="end"
    >
      <Button onClick={onPreviousSuspect}>Previous</Button>
      <Button onClick={onNextSuspect}>Next</Button>
    </Flex>
  );
}

type TextFieldProps<TSuspect extends SuspectCardData | SuspectExtendedInfoData> = {
  /**
   * The ID of the suspect
   */
  suspectId: string;
  /**
   * The suspect object (SuspectCardData or SuspectExtendedInfoData)
   */
  suspect: TSuspect;
  /**
   * Label for the text field
   */
  label?: ReactNode;
  /**
   * Dot-notation path to the value in the suspect object (e.g., "name.pt")
   */
  valueKey: string;
  /**
   * Default value for the text field
   */
  defaultValue?: string;
  /**
   * Function to update the suspect in the store
   */
  updater: (id: string, value: TSuspect) => void;
} & Omit<InputProps, 'onChange' | 'value'>;

function TextField<TSuspect extends SuspectCardData | SuspectExtendedInfoData>({
  label,
  defaultValue,
  suspect,
  suspectId,
  updater,
  valueKey,
  ...rest
}: TextFieldProps<TSuspect>) {
  const [value, setValue] = useState(defaultValue || '');

  // Reset local state when suspect changes
  // biome-ignore lint/correctness/useExhaustiveDependencies: set up name initial values
  useEffect(() => {
    if (defaultValue) {
      setValue(defaultValue);
    }
  }, [suspect.id]);

  const handleBlur = () => {
    if (suspectId && value !== defaultValue) {
      const copy = cloneDeep(suspect) as TSuspect;
      set(copy, valueKey, value);

      updater(suspect.id, copy);
    }
  };

  return (
    <Input
      onBlur={handleBlur}
      onChange={(e) => setValue(e.target.value)}
      placeholder={label ? String(label) : ''}
      value={value}
      {...rest}
    />
  );
}

type RadioSelectionGroupProps = {
  label: ReactNode;
  suspectId: string;
  valueKey: keyof SuspectCardData | keyof SuspectExtendedInfoData;
  value: string;
  options: RadioGroupProps['options'];
  updater: (id: string, key: string, value: string) => void;
};

function RadioSelectionGroup({
  label,
  suspectId,
  valueKey,
  value,
  options,
  updater,
}: RadioSelectionGroupProps) {
  return (
    <Flex vertical>
      <Typography.Text strong>{label}</Typography.Text>
      <Radio.Group
        onChange={(e) => updater(suspectId, valueKey, e.target.value)}
        options={options}
        size="small"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        }}
        value={value}
      />
    </Flex>
  );
}

type SelectionFieldProps = {
  label: ReactNode;
  suspectId: string;
  valueKey: keyof SuspectCardData | keyof SuspectExtendedInfoData;
  value: string;
  options: SelectProps['options'];
  updater: (id: string, key: string, value: string) => void;
  disabled?: boolean;
};

function SelectionField({
  label,
  suspectId,
  valueKey,
  value,
  options,
  updater,
  disabled,
}: SelectionFieldProps) {
  return (
    <Flex vertical>
      <Typography.Text strong>{label}</Typography.Text>
      <Select
        disabled={disabled}
        onChange={(value) => updater(suspectId, valueKey, value)}
        options={options}
        placeholder={typeof label === 'string' ? label : ''}
        style={{ width: '100%', marginTop: 6 }}
        value={value}
      />
    </Flex>
  );
}

type SuspectBasicInfoProps = {
  suspect: SuspectCardData;
  updateSuspectKeyValue: (id: string, key: string, value: unknown) => void;
};

function SuspectBasicInfo({ suspect, updateSuspectKeyValue }: SuspectBasicInfoProps) {
  return (
    <div className="grid grid-2 gap-4 my-4">
      <RadioSelectionGroup
        label="Gender"
        options={GENDER_OPTIONS}
        suspectId={suspect.id}
        updater={updateSuspectKeyValue}
        value={suspect.gender}
        valueKey="gender"
      />

      <RadioSelectionGroup
        label="Race"
        options={RACE_OPTIONS}
        suspectId={suspect.id}
        updater={updateSuspectKeyValue}
        value={suspect.race}
        valueKey="race"
      />

      <RadioSelectionGroup
        label="Build"
        options={BUILD_OPTIONS}
        suspectId={suspect.id}
        updater={updateSuspectKeyValue}
        value={suspect.build}
        valueKey="build"
      />

      <RadioSelectionGroup
        label="Height"
        options={HEIGHT_OPTIONS}
        suspectId={suspect.id}
        updater={updateSuspectKeyValue}
        value={suspect.height}
        valueKey="height"
      />
    </div>
  );
}

type SuspectExtendedInfoProps = {
  suspect: SuspectCardData;
  suspectExtendedInfo: SuspectExtendedInfoData;
  updateExtendedKeyValue: (id: string, key: string, value: unknown) => void;
  addExtendedInfoEntryToUpdate: UseResourceFirestoreDataReturnType<SuspectExtendedInfoData>['addEntryToUpdate'];
  personalityOptions: string[];
};

function SuspectExtendedInfoForm({
  suspect,
  suspectExtendedInfo,
  updateExtendedKeyValue,
  addExtendedInfoEntryToUpdate,
  personalityOptions,
}: SuspectExtendedInfoProps) {
  const inferredField = (
    <Tooltip title="This field is inferred from Testimony Answers">
      <InfoCircleOutlined />
    </Tooltip>
  );

  const onInfer = useInferFieldsFromTestimonies(addExtendedInfoEntryToUpdate);

  const handleInfer = () => {
    onInfer(suspectExtendedInfo);
  };

  return (
    <>
      <Flex
        gap={8}
        vertical
      >
        <Typography.Title
          italic
          level={5}
        >
          Extended Info{' '}
          <AddDataModal
            addSuspectExtendedInfo={addExtendedInfoEntryToUpdate}
            suspect={suspect}
            suspectExtendedInfo={suspectExtendedInfo}
          />
        </Typography.Title>

        <Flex
          gap={4}
          vertical
        >
          <Typography.Text strong>
            Prompt{' '}
            <DescriptionPromptButton
              extendedInfo={suspectExtendedInfo}
              suspect={suspect}
            />
          </Typography.Text>
          <TextField
            defaultValue={suspectExtendedInfo?.prompt || ''}
            label="Prompt"
            suspect={suspectExtendedInfo}
            suspectId={suspect.id}
            updater={addExtendedInfoEntryToUpdate}
            valueKey="prompt"
          />
        </Flex>

        <Flex
          gap={4}
          vertical
        >
          <Typography.Text strong>Description</Typography.Text>
          <TextField
            defaultValue={suspectExtendedInfo.description || ''}
            label="Description"
            suspect={suspectExtendedInfo}
            suspectId={suspect.id}
            updater={addExtendedInfoEntryToUpdate}
            valueKey="description"
          />
        </Flex>
      </Flex>
      <div className="grid grid-2 gap-4 my-4">
        <Flex
          gap={6}
          vertical
        >
          <Typography.Text strong>Animal</Typography.Text>
          <TextField
            defaultValue={suspectExtendedInfo.animal || ''}
            label="Animal"
            suspect={suspectExtendedInfo}
            suspectId={suspect.id}
            updater={addExtendedInfoEntryToUpdate}
            valueKey="animal"
          />
        </Flex>

        <Flex
          gap={6}
          vertical
        >
          <Typography.Text strong>Occupation</Typography.Text>
          <TextField
            defaultValue={suspectExtendedInfo.occupation || ''}
            label="Occupation"
            suspect={suspectExtendedInfo}
            suspectId={suspect.id}
            updater={addExtendedInfoEntryToUpdate}
            valueKey="occupation"
          />
        </Flex>

        <Flex
          gap={6}
          vertical
        >
          <Typography.Text strong>Ethnicity</Typography.Text>
          <TextField
            defaultValue={suspectExtendedInfo.ethnicity || ''}
            label="Ethnicity"
            suspect={suspectExtendedInfo}
            suspectId={suspect.id}
            updater={addExtendedInfoEntryToUpdate}
            valueKey="ethnicity"
          />
        </Flex>

        <SelectionField
          disabled
          label={<>Zodiac Sign {inferredField}</>}
          options={ZODIAC_SIGN_OPTIONS}
          suspectId={suspect.id}
          updater={updateExtendedKeyValue}
          value={suspectExtendedInfo.zodiacSign}
          valueKey="zodiacSign"
        />

        <SelectionField
          disabled
          label={<>Alignment {inferredField}</>}
          options={ALIGNMENT_OPTIONS}
          suspectId={suspect.id}
          updater={updateExtendedKeyValue}
          value={suspectExtendedInfo.alignment}
          valueKey="alignment"
        />

        <SelectionField
          disabled
          label={<>MBTI {inferredField}</>}
          options={MBTI_OPTIONS.map((v) => ({ label: v, value: v }))}
          suspectId={suspect.id}
          updater={updateExtendedKeyValue}
          value={suspectExtendedInfo.mbti}
          valueKey="mbti"
        />

        <div style={{ gridColumn: 'span 2' }}>
          <Button
            block
            icon={<CloudSyncOutlined />}
            onClick={handleInfer}
            size="small"
          >
            Infer fields from Testimonies
          </Button>
        </div>

        <Flex
          gap={4}
          vertical
        >
          <Typography.Text strong>Tags</Typography.Text>
          <Select
            aria-label="Tags"
            defaultValue={suspectExtendedInfo.tags ?? []}
            mode="tags"
            onChange={(tags) => updateExtendedKeyValue(suspect.id, 'tags', tags.sort())}
            options={personalityOptions.map((trait) => ({ label: trait, value: trait }))}
            placeholder="Tags"
            size="small"
            style={{ width: '100%' }}
          />
        </Flex>
      </div>
    </>
  );
}

type SuspectFeaturesProps = {
  suspect: SuspectCardData;
  addEntryToUpdate: UseResourceFirestoreDataReturnType<SuspectCardData>['addEntryToUpdate'];
};

function SuspectFeatures({ suspect, addEntryToUpdate }: SuspectFeaturesProps) {
  const features = suspect.features ?? [];

  const onUpdateFeature = (featureId: string) => {
    const updatedFeatures = features.includes(featureId)
      ? features.filter((id) => id !== featureId)
      : [...features, featureId];

    addEntryToUpdate(suspect.id, { ...suspect, features: updatedFeatures });
  };
  return (
    <Flex
      gap={6}
      vertical
    >
      <Typography.Title
        italic
        level={5}
      >
        Image Features for gb style
      </Typography.Title>
      <div className="grid grid-2">
        {FEATURES_BY_GROUP.map((group) => (
          <div
            className="my-4"
            key={group.title}
          >
            <Typography.Text strong>{group.title}</Typography.Text>
            {group.features.map((feature) => (
              <Flex
                className="my-2"
                gap={4}
                key={feature.id}
              >
                <Switch
                  checked={features.includes(feature.id)}
                  onChange={() => onUpdateFeature(feature.id)}
                  size="small"
                />{' '}
                {feature.label}
              </Flex>
            ))}
          </div>
        ))}
      </div>
    </Flex>
  );
}
