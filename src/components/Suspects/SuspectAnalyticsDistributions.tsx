import { Col, Collapse, Flex, Row, Segmented, Select, Typography } from 'antd';
import { useMemo, useState } from 'react';
import {
  type AnalyticsDisplayMode,
  SuspectAnalyticsChart,
  SuspectAnalyticsSeriesChart,
} from './SuspectAnalyticsCharts';
import {
  type AnalyticsEntry,
  getAnalyticsDistribution,
  getCountDistribution,
  getFeatureGroups,
  getMBTIDimensions,
  getNameInitialDistribution,
  MISSING_CATEGORY,
  percentage,
} from './suspectAnalytics';

type SuspectAnalyticsDistributionsProps = {
  /** Read-only profiles in the selected deck cohort. */
  entries: AnalyticsEntry[];
};

export function SuspectAnalyticsDistributions({ entries }: SuspectAnalyticsDistributionsProps) {
  const [mode, setMode] = useState<AnalyticsDisplayMode>('count');
  const [limit, setLimit] = useState(10);
  const groups = useMemo(() => {
    const features = getAnalyticsDistribution(entries, 'features');
    const observed = features.categories
      .filter(({ key }) => key !== MISSING_CATEGORY)
      .sort((a, b) => a.count - b.count || a.label.localeCompare(b.label));
    return [
      {
        key: 'demographics',
        label: 'Demographics',
        charts: [
          { title: 'Gender', distribution: getAnalyticsDistribution(entries, 'gender') },
          { title: 'Race', distribution: getAnalyticsDistribution(entries, 'race') },
          { title: 'Age groups', distribution: getAnalyticsDistribution(entries, 'age') },
          { title: 'Ethnicity', distribution: getAnalyticsDistribution(entries, 'ethnicity', limit) },
        ],
      },
      {
        key: 'physical',
        label: 'Physical attributes and features',
        charts: [
          { title: 'Build', distribution: getAnalyticsDistribution(entries, 'build') },
          { title: 'Height', distribution: getAnalyticsDistribution(entries, 'height') },
          {
            title: 'Most common features',
            distribution: getAnalyticsDistribution(entries, 'features', limit),
          },
          {
            title: 'Least common observed features',
            distribution: {
              ...features,
              categories: observed.slice(0, limit),
              omitted: Math.max(0, observed.length - limit),
            },
          },
          ...getFeatureGroups(entries).map(({ title, distribution }) => ({ title, distribution })),
        ],
      },
      {
        key: 'personality',
        label: 'Personality and background',
        charts: [
          { title: 'MBTI types', distribution: getAnalyticsDistribution(entries, 'mbti') },
          { title: 'Zodiac signs', distribution: getAnalyticsDistribution(entries, 'zodiacSign') },
          { title: 'Alignment', distribution: getAnalyticsDistribution(entries, 'alignment') },
          { title: 'Personality tags', distribution: getAnalyticsDistribution(entries, 'tags', limit) },
          { title: 'Occupation', distribution: getAnalyticsDistribution(entries, 'occupation', limit) },
          { title: 'Animals', distribution: getAnalyticsDistribution(entries, 'animal', limit) },
        ],
      },
      {
        key: 'names',
        label: 'Names and content density',
        charts: [
          { title: 'Features per profile', distribution: getCountDistribution(entries, 'features') },
          { title: 'Tags per profile', distribution: getCountDistribution(entries, 'tags') },
        ],
      },
    ];
  }, [entries, limit]);
  const initials = useMemo(() => {
    const pt = getNameInitialDistribution(entries, 'pt');
    const en = getNameInitialDistribution(entries, 'en');
    const keys = new Map(
      [...pt.categories, ...en.categories].map((category) => [category.key, category.label]),
    );
    return [...keys]
      .sort(([a], [b]) => {
        if (a === MISSING_CATEGORY) return 1;
        if (b === MISSING_CATEGORY) return -1;
        return a.localeCompare(b);
      })
      .map(([key, label]) => ({
        key,
        label,
        counts: [
          pt.categories.find((category) => category.key === key)?.count ?? 0,
          en.categories.find((category) => category.key === key)?.count ?? 0,
        ],
      }));
  }, [entries]);
  const dimensions = useMemo(() => getMBTIDimensions(entries), [entries]);
  return (
    <Flex
      gap={16}
      vertical
    >
      <Flex
        align="center"
        gap={12}
        wrap
      >
        <Typography.Text>Display</Typography.Text>
        <Segmented
          aria-label="Distribution display"
          onChange={setMode}
          options={[
            { label: 'Counts', value: 'count' },
            { label: 'Percentages', value: 'percent' },
          ]}
          value={mode}
        />
        <Select
          aria-label="Distribution category limit"
          onChange={setLimit}
          options={[
            { label: 'Top 10 categories', value: 10 },
            { label: 'Top 20 categories', value: 20 },
          ]}
          style={{ minWidth: 180 }}
          value={limit}
        />
      </Flex>
      <Typography.Paragraph type="secondary">
        Percentages use all {entries.length} selected profiles, including those with missing data. Features
        and tags are multi-response: their percentages can add up to more than 100%. Category limits apply to
        free-text and list fields, not ordered demographic/personality scales.
      </Typography.Paragraph>
      <Collapse
        defaultActiveKey={['demographics']}
        items={groups.map((group) => ({
          key: group.key,
          label: group.label,
          children: (
            <Row gutter={[16, 16]}>
              {group.charts.map(({ title, distribution }) => (
                <Col
                  key={title}
                  xl={12}
                  xs={24}
                >
                  <SuspectAnalyticsChart
                    distribution={distribution}
                    mode={mode}
                    title={title}
                  />
                </Col>
              ))}
              {group.key === 'personality' && (
                <Col xs={24}>
                  <SuspectAnalyticsSeriesChart
                    data={dimensions.map((dimension) => ({
                      key: dimension.label,
                      label: dimension.label,
                      values: [dimension.leftCount, dimension.rightCount].map((count) => ({
                        count,
                        percent: percentage(count, dimension.total),
                      })),
                    }))}
                    description={`Only ${dimensions[0].total} valid MBTI profiles contribute to dichotomies; ${dimensions[0].excluded} missing/invalid profiles are excluded. Percentages use valid MBTI profiles, not the full cohort.`}
                    percent={mode === 'percent'}
                    series={['E / S / T / J', 'I / N / F / P']}
                    title="MBTI dichotomies"
                  />
                </Col>
              )}
              {group.key === 'names' && (
                <Col xs={24}>
                  <SuspectAnalyticsSeriesChart
                    data={initials.map(({ key, label, counts }) => ({
                      key,
                      label,
                      values: counts.map((count) => ({ count, percent: percentage(count, entries.length) })),
                    }))}
                    description={`Each language counts all ${entries.length} selected profiles separately. Accented initials are normalized; missing and non-Latin initials remain visible.`}
                    percent={mode === 'percent'}
                    series={['Portuguese', 'English']}
                    title="Name initials by language"
                  />
                </Col>
              )}
            </Row>
          ),
        }))}
      />
    </Flex>
  );
}
