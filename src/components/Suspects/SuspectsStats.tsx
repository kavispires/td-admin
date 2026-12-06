import { ReloadOutlined } from '@ant-design/icons';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { Alert, Button, Card, Col, Empty, Flex, Row, Select, Statistic, Table, Tabs, Typography } from 'antd';
import { useMemo, useState } from 'react';
import { formatAnalyticsPercent, SuspectAnalyticsChart } from './SuspectAnalyticsCharts';
import { SuspectAnalyticsCoverage } from './SuspectAnalyticsCoverage';
import { SuspectAnalyticsCrossReferences } from './SuspectAnalyticsCrossReferences';
import { SuspectAnalyticsDistributions } from './SuspectAnalyticsDistributions';
import {
  createAnalyticsEntries,
  getAnalyticsCoverage,
  getAnalyticsDistribution,
  getCountDistribution,
  getDeckOptions,
  MISSING_CATEGORY,
  selectAnalyticsDecks,
} from './suspectAnalytics';

type SuspectsStatsProps = {
  /** Current merged core profiles, including pending edits. */
  suspectsQuery: UseResourceFirestoreDataReturnType<SuspectCardData>;
  /** Current optional extended records, including pending edits. */
  suspectsExtendedInfoQuery: UseResourceFirestoreDataReturnType<SuspectExtendedInfoData>;
};

export function SuspectsStats({ suspectsQuery, suspectsExtendedInfoQuery }: SuspectsStatsProps) {
  const [decks, setDecks] = useState<string[]>([]);
  const allEntries = useMemo(
    () => createAnalyticsEntries(suspectsQuery.data, suspectsExtendedInfoQuery.data),
    [suspectsQuery.data, suspectsExtendedInfoQuery.data],
  );
  const deckOptions = useMemo(() => getDeckOptions(allEntries), [allEntries]);
  const entries = useMemo(() => selectAnalyticsDecks(allEntries, decks), [allEntries, decks]);
  const coverage = useMemo(() => getAnalyticsCoverage(entries), [entries]);
  const overview = useMemo(
    () => ({
      gender: getAnalyticsDistribution(entries, 'gender'),
      age: getAnalyticsDistribution(entries, 'age'),
      features: getCountDistribution(entries, 'features'),
      tags: getCountDistribution(entries, 'tags'),
      mbti: getAnalyticsDistribution(entries, 'mbti'),
      zodiac: getAnalyticsDistribution(entries, 'zodiacSign'),
      alignment: getAnalyticsDistribution(entries, 'alignment'),
      uniqueFeatures: getAnalyticsDistribution(entries, 'features').categories.filter(
        ({ key }) => key !== MISSING_CATEGORY,
      ).length,
      uniqueTags: getAnalyticsDistribution(entries, 'tags').categories.filter(
        ({ key }) => key !== MISSING_CATEGORY,
      ).length,
    }),
    [entries],
  );
  const extendedCoverage = coverage.find(({ id }) => id === 'extendedInfo');
  const descriptionCoverage = coverage.find(({ id }) => id === 'description');
  const gaps = coverage.filter(({ id }) =>
    ['name.pt', 'name.en', 'description', 'prompt', 'extendedInfo'].includes(id),
  );
  const metrics = [
    { title: 'Selected profiles', value: entries.length, detail: `${allEntries.length} in the full library` },
    {
      title: 'Extended-info coverage',
      value: formatAnalyticsPercent(extendedCoverage?.percent ?? null),
      detail: `${extendedCoverage?.populated ?? 0} / ${entries.length} profiles`,
    },
    {
      title: 'Description coverage',
      value: formatAnalyticsPercent(descriptionCoverage?.percent ?? null),
      detail: `${descriptionCoverage?.populated ?? 0} / ${entries.length} profiles`,
    },
    { title: 'Distinct features', value: overview.uniqueFeatures, detail: 'Observed in the selection' },
    { title: 'Distinct tags', value: overview.uniqueTags, detail: 'Observed in the selection' },
  ];
  const empty = (
    <Empty
      description={
        allEntries.length ? 'No profiles match the selected decks' : 'No suspect profiles available'
      }
      image={Empty.PRESENTED_IMAGE_SIMPLE}
    />
  );

  return (
    <Flex
      gap={20}
      style={{ minWidth: 0 }}
      vertical
    >
      <div>
        <Typography.Title
          level={3}
          style={{ marginTop: 0 }}
        >
          Suspect Database Analytics
        </Typography.Title>
        <Typography.Paragraph type="secondary">
          Explore the current suspect library, data coverage, and relationships between attributes. All charts
          and tables use the deck selection below.
        </Typography.Paragraph>
      </div>
      <Card size="small">
        <Flex
          gap={12}
          vertical
        >
          <Typography.Text strong>Deck types</Typography.Text>
          <Flex
            align="center"
            gap={12}
            wrap
          >
            <Select<string[]>
              allowClear
              aria-label="Analytics deck types"
              maxTagCount="responsive"
              mode="multiple"
              onChange={setDecks}
              options={deckOptions}
              placeholder="All decks"
              style={{ flex: '1 1 280px', maxWidth: 640, minWidth: 0 }}
              value={decks}
            />
            <Button
              disabled={!decks.length}
              icon={<ReloadOutlined aria-hidden />}
              onClick={() => setDecks([])}
            >
              Reset decks
            </Button>
          </Flex>
          <Typography.Text
            aria-live="polite"
            role="status"
          >
            Showing {entries.length} of {allEntries.length} profiles ·{' '}
            {decks.length
              ? `${decks.length} deck type${decks.length === 1 ? '' : 's'} selected`
              : 'All decks'}
          </Typography.Text>
          <Typography.Text type="secondary">
            Clear the selection to restore all decks. Listing filters do not affect analytics.
          </Typography.Text>
        </Flex>
      </Card>
      {(suspectsQuery.isDirty || suspectsExtendedInfoQuery.isDirty) && (
        <Alert
          showIcon
          title="Analytics include unsaved changes"
          type="info"
        />
      )}
      <Row gutter={[12, 12]}>
        {metrics.map((metric) => (
          <Col
            flex="1 1 180px"
            key={metric.title}
          >
            <Card
              size="small"
              style={{ height: '100%' }}
            >
              <Statistic
                title={metric.title}
                value={metric.value}
              />
              <Typography.Text type="secondary">{metric.detail}</Typography.Text>
            </Card>
          </Col>
        ))}
      </Row>
      <Tabs
        destroyOnHidden
        items={[
          {
            key: 'overview',
            label: 'Overview',
            children: entries.length ? (
              <Row gutter={[16, 16]}>
                {[
                  { title: 'Gender composition', distribution: overview.gender },
                  { title: 'Age overview', distribution: overview.age },
                  { title: 'Feature count per profile', distribution: overview.features },
                  { title: 'Tag count per profile', distribution: overview.tags },
                ].map(({ title, distribution }) => (
                  <Col
                    key={title}
                    lg={12}
                    xs={24}
                  >
                    <SuspectAnalyticsChart
                      colorful
                      distribution={distribution}
                      title={title}
                    />
                  </Col>
                ))}
                <Col xs={24}>
                  <Typography.Title level={4}>Personality and inferred fields</Typography.Title>
                  <Typography.Paragraph type="secondary">
                    Current MBTI, zodiac, and alignment values, including unsaved inference edits. These
                    fields can also be entered manually; analytics does not run inference or change profiles.
                  </Typography.Paragraph>
                </Col>
                {[
                  { title: 'MBTI overview', distribution: overview.mbti },
                  { title: 'Zodiac overview', distribution: overview.zodiac },
                  { title: 'Alignment overview', distribution: overview.alignment },
                ].map(({ title, distribution }) => (
                  <Col
                    key={title}
                    lg={12}
                    xl={8}
                    xs={24}
                  >
                    <SuspectAnalyticsChart
                      colorful
                      distribution={distribution}
                      title={title}
                    />
                  </Col>
                ))}
                <Col xs={24}>
                  <Card title="Authoring gaps at a glance">
                    <Typography.Paragraph type="secondary">
                      Missing data is not automatically an error. See Data coverage for all fields and
                      optional-field context.
                    </Typography.Paragraph>
                    <Table
                      aria-label="Authoring gaps at a glance"
                      columns={[
                        { title: 'Field', dataIndex: 'label', key: 'label' },
                        { title: 'Missing profiles', dataIndex: 'missing', key: 'missing' },
                        {
                          title: 'Populated / selected',
                          key: 'populated',
                          render: (_: unknown, row: (typeof gaps)[number]) =>
                            `${row.populated} / ${entries.length}`,
                        },
                      ]}
                      dataSource={gaps}
                      pagination={false}
                      rowKey="id"
                      scroll={{ x: 420 }}
                      size="small"
                    />
                  </Card>
                </Col>
              </Row>
            ) : (
              empty
            ),
          },
          {
            key: 'coverage',
            label: 'Data coverage',
            children: entries.length ? <SuspectAnalyticsCoverage entries={entries} /> : empty,
          },
          {
            key: 'distributions',
            label: 'Distributions',
            children: entries.length ? <SuspectAnalyticsDistributions entries={entries} /> : empty,
          },
          {
            key: 'cross-references',
            label: 'Cross-references',
            children: entries.length ? <SuspectAnalyticsCrossReferences entries={entries} /> : empty,
          },
        ]}
      />
    </Flex>
  );
}
