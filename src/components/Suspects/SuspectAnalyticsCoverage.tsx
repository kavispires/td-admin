import { Card, Col, Row, Table, Tag, Typography } from 'antd';
import { useMemo } from 'react';
import { formatAnalyticsPercent, SuspectAnalyticsChart } from './SuspectAnalyticsCharts';
import { type AnalyticsEntry, getAnalyticsCoverage } from './suspectAnalytics';

type SuspectAnalyticsCoverageProps = {
  /** Read-only profiles in the selected deck cohort. */
  entries: AnalyticsEntry[];
};

export function SuspectAnalyticsCoverage({ entries }: SuspectAnalyticsCoverageProps) {
  const coverage = useMemo(() => getAnalyticsCoverage(entries), [entries]);
  const authoring = coverage.filter(({ id }) =>
    [
      'name.pt',
      'name.en',
      'persona.pt',
      'persona.en',
      'extendedInfo',
      'description',
      'prompt',
      'animal',
      'occupation',
      'mbti',
      'zodiacSign',
      'alignment',
      'tags',
    ].includes(id),
  );
  return (
    <Row gutter={[16, 16]}>
      <Col xs={24}>
        <Typography.Paragraph type="secondary">
          Coverage measures populated fields, not correctness or requiredness. Different decks may
          intentionally leave different fields blank. Empty text/lists are missing; false and zero are
          populated. An existing blank extended-info object is different from no object.
        </Typography.Paragraph>
      </Col>
      <Col
        lg={10}
        xs={24}
      >
        <SuspectAnalyticsChart
          description="Populated profiles as a percentage of every profile in the current selection."
          distribution={{
            total: entries.length,
            multiValue: true,
            omitted: 0,
            categories: authoring.map(({ id, label, populated, percent }) => ({
              key: id,
              label,
              count: populated,
              percent,
            })),
          }}
          mode="percent"
          title="Authoring field coverage"
        />
      </Col>
      <Col
        lg={14}
        xs={24}
      >
        <Card title="Coverage by field">
          <Table
            aria-label="Coverage by field"
            columns={[
              {
                title: 'Field',
                dataIndex: 'label',
                key: 'label',
                render: (label: string, row: (typeof coverage)[number]) => (
                  <>
                    {label}
                    {row.optional && <Tag style={{ marginInlineStart: 8 }}>Optional</Tag>}
                  </>
                ),
              },
              {
                title: 'Source',
                dataIndex: 'source',
                key: 'source',
                filters: [
                  { text: 'Core', value: 'core' },
                  { text: 'Extended', value: 'extended' },
                ],
                onFilter: (value, row) => row.source === value,
              },
              {
                title: 'Populated',
                dataIndex: 'populated',
                key: 'populated',
                sorter: (a, b) => a.populated - b.populated,
              },
              {
                title: 'Missing',
                dataIndex: 'missing',
                key: 'missing',
                sorter: (a, b) => a.missing - b.missing,
              },
              {
                title: 'Coverage',
                dataIndex: 'percent',
                key: 'percent',
                render: formatAnalyticsPercent,
                sorter: (a, b) => (a.percent ?? -1) - (b.percent ?? -1),
              },
            ]}
            dataSource={coverage}
            pagination={false}
            rowKey="id"
            scroll={{ x: 580 }}
            size="small"
          />
        </Card>
      </Col>
    </Row>
  );
}
