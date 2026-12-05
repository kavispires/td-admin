import { Alert, Card, Flex, Form, Select, Table, Tooltip, Typography, theme } from 'antd';
import { useMemo, useState } from 'react';
import { formatAnalyticsPercent, SuspectAnalyticsSeriesChart } from './SuspectAnalyticsCharts';
import {
  type AnalyticsEntry,
  type AnalyticsField,
  type AnalyticsNormalization,
  analyticsFieldLabel,
  CROSS_REFERENCE_FIELDS,
  getAnalyticsCrossReference,
} from './suspectAnalytics';

const PRESETS: { label: string; row: AnalyticsField; column: AnalyticsField }[] = [
  { label: 'Gender x Age', row: 'gender', column: 'age' },
  { label: 'Race x Gender', row: 'race', column: 'gender' },
  { label: 'Height x Build', row: 'height', column: 'build' },
  { label: 'MBTI x Alignment', row: 'mbti', column: 'alignment' },
  { label: 'Features x Tags', row: 'features', column: 'tags' },
];

type SuspectAnalyticsCrossReferencesProps = {
  /** Read-only profiles in the selected deck cohort. */
  entries: AnalyticsEntry[];
};

export function SuspectAnalyticsCrossReferences({ entries }: SuspectAnalyticsCrossReferencesProps) {
  const { token } = theme.useToken();
  const [rowField, setRowField] = useState<AnalyticsField>('gender');
  const [columnField, setColumnField] = useState<AnalyticsField>('age');
  const [normalization, setNormalization] = useState<AnalyticsNormalization>('count');
  const [limit, setLimit] = useState(10);
  const matrix = useMemo(
    () => getAnalyticsCrossReference(entries, rowField, columnField, limit),
    [entries, rowField, columnField, limit],
  );
  const options = CROSS_REFERENCE_FIELDS.map(({ id, label }) => ({ value: id, label }));
  const preset = PRESETS.findIndex((item) => item.row === rowField && item.column === columnField);
  const cellValue = (cell: (typeof matrix.cells)[number][number]) =>
    normalization === 'row' ? cell.rowPercent : normalization === 'column' ? cell.columnPercent : cell.count;
  const maxCount = Math.max(1, ...matrix.cells.flat().map(({ count }) => count));
  const denominator =
    normalization === 'row'
      ? 'Each percentage uses all profiles in its row category, before display limits.'
      : normalization === 'column'
        ? 'Each percentage uses all profiles in its column category, before display limits.'
        : 'Each cell counts distinct profiles matching both categories.';
  const multiValue = matrix.rows.multiValue || matrix.columns.multiValue;
  return (
    <Flex
      gap={16}
      vertical
    >
      <Form layout="vertical">
        <Flex
          gap={16}
          wrap
        >
          <Form.Item
            label="Preset"
            style={{ minWidth: 190, flex: 1 }}
          >
            <Select
              aria-label="Cross-reference preset"
              onChange={(index) => {
                setRowField(PRESETS[index].row);
                setColumnField(PRESETS[index].column);
              }}
              options={PRESETS.map(({ label }, index) => ({ value: index, label }))}
              placeholder="Custom"
              value={preset < 0 ? undefined : preset}
            />
          </Form.Item>
          <Form.Item
            label="Rows"
            style={{ minWidth: 150, flex: 1 }}
          >
            <Select<AnalyticsField>
              aria-label="Cross-reference rows"
              onChange={setRowField}
              options={options}
              value={rowField}
            />
          </Form.Item>
          <Form.Item
            label="Columns"
            style={{ minWidth: 150, flex: 1 }}
          >
            <Select<AnalyticsField>
              aria-label="Cross-reference columns"
              onChange={setColumnField}
              options={options}
              value={columnField}
            />
          </Form.Item>
          <Form.Item
            label="Cell values"
            style={{ minWidth: 180, flex: 1 }}
          >
            <Select<AnalyticsNormalization>
              aria-label="Cross-reference cell values"
              onChange={setNormalization}
              options={[
                { value: 'count', label: 'Profile counts' },
                { value: 'row', label: 'Row percentages' },
                { value: 'column', label: 'Column percentages' },
              ]}
              value={normalization}
            />
          </Form.Item>
          <Form.Item
            label="Category limit"
            style={{ minWidth: 140, flex: 1 }}
          >
            <Select
              aria-label="Cross-reference category limit"
              onChange={setLimit}
              options={[
                { value: 10, label: 'Top 10 per axis' },
                { value: 20, label: 'Top 20 per axis' },
              ]}
              value={limit}
            />
          </Form.Item>
        </Flex>
      </Form>
      {rowField === columnField ? (
        <Alert
          showIcon
          title="Choose two different attributes"
          type="warning"
        />
      ) : (
        <>
          <Typography.Paragraph type="secondary">
            {entries.length} selected profiles. {denominator}{' '}
            {multiValue &&
              'Features/tags are multi-response: a profile can occur in several cells, so totals and percentages may exceed the cohort size or 100%.'}{' '}
            Missing values remain explicit categories. Color intensity follows the displayed value; numbers
            are always available.
            {(matrix.rows.omitted > 0 || matrix.columns.omitted > 0) &&
              ` Category limits affect ${matrix.rows.omitted} row and ${matrix.columns.omitted} column categories. Scalar values are combined as Other; extra feature/tag categories are not shown. Denominators do not shrink.`}
          </Typography.Paragraph>
          <Card
            styles={{ title: { whiteSpace: 'normal' } }}
            title={`${analyticsFieldLabel(rowField)} x ${analyticsFieldLabel(columnField)}`}
          >
            <Table
              aria-label="Cross-reference heatmap"
              columns={[
                {
                  title: `${analyticsFieldLabel(rowField)} / ${analyticsFieldLabel(columnField)}`,
                  key: 'row',
                  fixed: 'left',
                  width: 170,
                  render: (_: unknown, row: { index: number }) => (
                    <Flex vertical>
                      <Typography.Text strong>{matrix.rows.categories[row.index].label}</Typography.Text>
                      <Typography.Text type="secondary">
                        {matrix.rows.categories[row.index].count} profiles
                      </Typography.Text>
                    </Flex>
                  ),
                },
                ...matrix.columns.categories.map((column, columnIndex) => ({
                  title: (
                    <span>
                      {column.label}
                      <br />
                      <Typography.Text type="secondary">{column.count} profiles</Typography.Text>
                    </span>
                  ),
                  key: column.key,
                  width: 125,
                  render: (_: unknown, row: { index: number }) => {
                    const cell = matrix.cells[row.index][columnIndex];
                    const value = cellValue(cell);
                    const intensity = Math.min(
                      1,
                      (value ?? 0) / (normalization === 'count' ? maxCount : 100),
                    );
                    const rowCategory = matrix.rows.categories[row.index];
                    const label = `${rowCategory.label} / ${column.label}: ${cell.count} profiles; ${formatAnalyticsPercent(cell.rowPercent)} of row (${rowCategory.count}), ${formatAnalyticsPercent(cell.columnPercent)} of column (${column.count})`;
                    return (
                      <Tooltip title={label}>
                        <div
                          aria-label={label}
                          role="img"
                          style={{
                            background: `color-mix(in srgb, ${token.colorPrimary} ${Math.round(intensity * 28)}%, ${token.colorBgContainer})`,
                            color: token.colorText,
                            borderRadius: token.borderRadiusSM,
                            padding: '10px 6px',
                            textAlign: 'center',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {normalization === 'count' ? cell.count : formatAnalyticsPercent(value)}
                        </div>
                      </Tooltip>
                    );
                  },
                })),
              ]}
              dataSource={matrix.rows.categories.map(({ key }, index) => ({ key, index }))}
              pagination={false}
              rowKey="key"
              scroll={{ x: 170 + matrix.columns.categories.length * 125 }}
              size="small"
            />
          </Card>
          {matrix.columns.categories.length <= 8 && matrix.rows.categories.length <= 12 ? (
            <SuspectAnalyticsSeriesChart
              data={matrix.rows.categories.map((row, index) => ({
                key: row.key,
                label: row.label,
                values: matrix.cells[index].map((cell) => ({
                  count: cell.count,
                  percent:
                    normalization === 'row'
                      ? cell.rowPercent
                      : normalization === 'column'
                        ? cell.columnPercent
                        : null,
                })),
              }))}
              description={`${denominator} ${multiValue ? 'Overlapping memberships can make stacked totals exceed 100%.' : normalization === 'column' ? 'Column percentages do not sum to 100% within each row.' : ''}`}
              percent={normalization !== 'count'}
              series={matrix.columns.categories.map(({ label }) => label)}
              stacked
              title="Cross-reference stacked bars"
            />
          ) : (
            <Typography.Text type="secondary">
              The heatmap shows the full displayed cross-reference. Stacked bars are available for up to 12
              rows and 8 columns to keep the legend readable.
            </Typography.Text>
          )}
        </>
      )}
    </Flex>
  );
}
