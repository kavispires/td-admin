import { useQueryParams } from '@hooks/useQueryParams';
import type { SuspectCardData } from '@types';
import { Flex, Select, Switch, Typography } from 'antd';
import { orderBy } from 'lodash';
import { FEATURES_BY_GROUP } from './options';

const flatFeatures = orderBy(
  FEATURES_BY_GROUP.reduce((acc: { value: string; label: string }[], group) => {
    group.features.forEach((feature) => {
      acc.push({ value: feature.id, label: `${group.title}: ${feature.label}` });
    });
    return acc;
  }, []),
  ['label'],
  ['asc'],
);

console.log(
  'flatFeatures',
  flatFeatures.map((f) => f.value),
);

export function FeaturesFilterBar() {
  const { addParam, queryParams } = useQueryParams();

  return (
    <Flex
      className="suspects-listing__highlight"
      gap={8}
      vertical
    >
      <Typography.Text strong>Feature Highlight</Typography.Text>
      <Select
        allowClear
        aria-label="Feature Highlight"
        onChange={(value) => addParam('activeFeature', value)}
        options={flatFeatures}
        size="small"
        style={{ width: '100%' }}
        value={queryParams.get('activeFeature') || undefined}
      />
    </Flex>
  );
}

type ActiveFeatureSwitchProps = {
  entry: SuspectCardData;
  updateSuspectFeature: (id: string, feature: string) => void;
  activeFeature?: string;
};

export function ActiveFeatureSwitch({
  entry,
  updateSuspectFeature,
  activeFeature,
}: ActiveFeatureSwitchProps) {
  if (!activeFeature) return null;

  return (
    <Flex
      align="center"
      className="suspects-listing__toggle"
      gap={8}
      wrap
    >
      <Typography.Text keyboard>{activeFeature}:</Typography.Text>
      <Switch
        aria-label={`${activeFeature} for ${entry.id}`}
        checked={entry.features?.includes(activeFeature)}
        checkedChildren={'✓'}
        onChange={() => updateSuspectFeature(entry.id, activeFeature)}
        unCheckedChildren={'✗'}
      />
    </Flex>
  );
}
