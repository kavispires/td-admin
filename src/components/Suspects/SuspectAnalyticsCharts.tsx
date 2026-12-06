import { TableOutlined } from '@ant-design/icons';
import { Button, Card, Empty, Flex, Table, Typography, theme } from 'antd';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { type AnalyticsDistribution, MISSING_CATEGORY } from './suspectAnalytics';

export type AnalyticsDisplayMode = 'count' | 'percent';

export function formatAnalyticsPercent(value: number | null) {
  return value === null ? 'N/A' : `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
}

type AnalyticsChartProps = {
  /** Accessible chart/card title. */
  title: string;
  /** Profile counts and original cohort denominators. */
  distribution: AnalyticsDistribution;
  /** Whether bars represent counts or profile prevalence. */
  mode?: AnalyticsDisplayMode;
  /** Explanation specific to this analysis. */
  description?: ReactNode;
  /** Use a category palette instead of one color; missing values stay grey. */
  colorful?: boolean;
};

export function SuspectAnalyticsChart({
  title,
  distribution,
  mode = 'count',
  description,
  colorful = false,
}: AnalyticsChartProps) {
  const { token } = theme.useToken();
  const [table, setTable] = useState(false);
  const { categories, total, multiValue, omitted } = distribution;
  const colors = [
    token.blue7,
    token.green7,
    token.purple7,
    token.orange7,
    token.cyan7,
    token.magenta7,
    token.red7,
    token.gold7,
    token.volcano7,
    token.geekblue7,
  ];
  const chartData = categories.map((category, index) => ({
    ...category,
    fill: colorful
      ? category.key === MISSING_CATEGORY
        ? token.colorTextQuaternary
        : colors[index % colors.length]
      : token.colorPrimary,
  }));
  return (
    <Card
      extra={
        <Button
          aria-label={`Show ${title} data table`}
          aria-pressed={table}
          icon={<TableOutlined />}
          onClick={() => setTable((previous) => !previous)}
          size="small"
          type={table ? 'primary' : 'default'}
        >
          Data
        </Button>
      }
      style={{ height: '100%', minWidth: 0 }}
      styles={{ header: { flexWrap: 'wrap', gap: 8, paddingBlock: 12 }, title: { whiteSpace: 'normal' } }}
      title={title}
    >
      <Flex
        gap={8}
        vertical
      >
        {description && <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>}
        <Typography.Text type="secondary">
          {total} profiles.{' '}
          {multiValue
            ? 'Each bar counts profiles with that value; memberships overlap.'
            : 'One category per profile.'}
          {omitted > 0 &&
            ` ${omitted} ${multiValue ? 'additional categories not shown' : 'categories combined as Other values'}.`}
        </Typography.Text>
        {!total || !categories.length ? (
          <Empty
            description="No profiles to analyze"
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        ) : table ? (
          <Table
            aria-label={`${title} data`}
            columns={[
              { title: 'Value', dataIndex: 'label', key: 'label' },
              { title: 'Profiles', dataIndex: 'count', key: 'count', align: 'right' },
              {
                title: '% of profiles',
                dataIndex: 'percent',
                key: 'percent',
                align: 'right',
                render: (value: number | null) => formatAnalyticsPercent(value),
              },
            ]}
            dataSource={categories}
            pagination={false}
            rowKey="key"
            scroll={{ x: 320 }}
            size="small"
          />
        ) : (
          <div
            aria-label={`${title} chart`}
            role="img"
          >
            <ResponsiveContainer
              height={Math.min(600, Math.max(220, categories.length * 28))}
              width="100%"
            >
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ left: 0, right: 12, top: 8 }}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke={token.colorBorderSecondary}
                  strokeDasharray="3 3"
                />
                <XAxis
                  allowDecimals={mode === 'percent'}
                  domain={mode === 'percent' ? [0, 100] : [0, 'auto']}
                  stroke={token.colorTextSecondary}
                  tickFormatter={(value: number) => (mode === 'percent' ? `${value}%` : String(value))}
                  type="number"
                />
                <YAxis
                  dataKey="key"
                  interval={0}
                  stroke={token.colorTextSecondary}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(key: string) => {
                    const label = categories.find((category) => category.key === key)?.label ?? key;
                    return label.length > 23 ? `${label.slice(0, 21)}...` : label;
                  }}
                  type="category"
                  width={145}
                />
                <Tooltip
                  content={({ active, label }) => {
                    const category = categories.find(({ key }) => key === label);
                    return active && category ? (
                      <div
                        style={{
                          background: token.colorBgElevated,
                          padding: 12,
                          border: `1px solid ${token.colorBorder}`,
                          color: token.colorText,
                        }}
                      >
                        <strong>{category.label}</strong>
                        <div>
                          {category.count} / {total} profiles ({formatAnalyticsPercent(category.percent)})
                        </div>
                      </div>
                    ) : null;
                  }}
                  cursor={{ fill: token.colorFillSecondary }}
                />
                <Bar
                  dataKey={mode === 'percent' ? 'percent' : 'count'}
                  fill={token.colorPrimary}
                  maxBarSize={22}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Flex>
    </Card>
  );
}

type AnalyticsSeriesChartProps = {
  /** Heading and accessible chart name. */
  title: string;
  /** Axis categories and aligned series counts/rates, preserving raw counts in percentage mode. */
  data: { key: string; label: string; values: { count: number; percent: number | null }[] }[];
  /** Names for each series, in values-array order. */
  series: string[];
  /** Whether the displayed values are percentages. */
  percent?: boolean;
  /** Whether series are stacked; overlapping categories may exceed 100%. */
  stacked?: boolean;
  /** Explanation including the denominator used for this chart. */
  description: ReactNode;
};

export function SuspectAnalyticsSeriesChart({
  title,
  data,
  series,
  percent = false,
  stacked = false,
  description,
}: AnalyticsSeriesChartProps) {
  const { token } = theme.useToken();
  const [table, setTable] = useState(false);
  const colors = [
    token.colorPrimary,
    token.colorSuccess,
    token.colorWarning,
    token.colorError,
    '#9d5bc2',
    '#4dbd9c',
    '#d9694c',
    '#8c9e5e',
  ];
  return (
    <Card
      extra={
        <Button
          aria-label={`Show ${title} data table`}
          aria-pressed={table}
          onClick={() => setTable(!table)}
          size="small"
        >
          Data
        </Button>
      }
      style={{ minWidth: 0 }}
      styles={{ header: { flexWrap: 'wrap', gap: 8, paddingBlock: 12 }, title: { whiteSpace: 'normal' } }}
      title={title}
    >
      <Typography.Paragraph type="secondary">{description}</Typography.Paragraph>
      {!data.length ? (
        <Empty
          description="No profiles to analyze"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      ) : table ? (
        <Table
          aria-label={`${title} data`}
          columns={[
            { title: 'Category', dataIndex: 'label', key: 'label' },
            ...series.map((label, index) => ({
              title: label,
              key: String(index),
              render: (_: unknown, row: (typeof data)[number]) =>
                percent
                  ? `${row.values[index].count} (${formatAnalyticsPercent(row.values[index].percent)})`
                  : row.values[index].count,
            })),
          ]}
          dataSource={data}
          pagination={false}
          rowKey="key"
          scroll={{ x: Math.max(320, series.length * 90 + 150) }}
          size="small"
        />
      ) : (
        <div
          aria-label={`${title} chart`}
          role="img"
        >
          <ResponsiveContainer
            height={Math.min(720, Math.max(300, data.length * (stacked ? 30 : 42)))}
            width="100%"
          >
            <BarChart
              data={data}
              layout="vertical"
              margin={{ right: 16 }}
            >
              <CartesianGrid
                horizontal={false}
                stroke={token.colorBorderSecondary}
              />
              <XAxis
                allowDecimals={percent}
                stroke={token.colorTextSecondary}
                tickFormatter={(value: number) => (percent ? `${value}%` : String(value))}
                type="number"
              />
              <YAxis
                dataKey="key"
                interval={0}
                stroke={token.colorTextSecondary}
                tick={{ fontSize: 11 }}
                tickFormatter={(key: string) => {
                  const label = data.find((row) => row.key === key)?.label ?? key;
                  return label.length > 20 ? `${label.slice(0, 18)}...` : label;
                }}
                type="category"
                width={130}
              />
              <Tooltip
                content={({ active, label }) => {
                  const row = data.find(({ key }) => key === label);
                  return active && row ? (
                    <div
                      style={{
                        background: token.colorBgElevated,
                        padding: 12,
                        border: `1px solid ${token.colorBorder}`,
                        color: token.colorText,
                        maxWidth: 320,
                      }}
                    >
                      <strong>{row.label}</strong>
                      {row.values.map((value, index) => (
                        <div key={`${index}-${series[index]}`}>
                          {series[index]}: {value.count} profiles
                          {percent && ` (${formatAnalyticsPercent(value.percent)})`}
                        </div>
                      ))}
                    </div>
                  ) : null;
                }}
                cursor={{ fill: token.colorFillSecondary }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {series.map((label, index) => (
                <Bar
                  dataKey={(row: (typeof data)[number]) =>
                    percent ? row.values[index].percent : row.values[index].count
                  }
                  fill={colors[index % colors.length]}
                  key={`${index}-${label}`}
                  maxBarSize={22}
                  name={label}
                  stackId={stacked ? 'profiles' : undefined}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
