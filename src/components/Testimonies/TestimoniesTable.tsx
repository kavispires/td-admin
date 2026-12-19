import { CloudSyncOutlined, FireFilled, SearchOutlined } from '@ant-design/icons';
import { PageContent } from '@components/Common/PageContent';
import type { useTestimoniesResource } from '@components/Testimonies/hooks/useTestimoniesResource';
import { useTestimonyCrossReferences } from '@components/Testimonies/hooks/useTestimonyCrossReferences';
import { useQueryParams } from '@hooks/useQueryParams';
import { useTableExpandableRows } from '@hooks/useTableExpandableRows';
import { useTablePagination } from '@hooks/useTablePagination';
import type { TestimonyStatementCardData } from '@types';
import {
  Button,
  Checkbox,
  Flex,
  Input,
  Rate,
  Segmented,
  Table,
  type TableProps,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import { orderBy, sample } from 'lodash';
import { useMemo, useState } from 'react';
import { TestimonyAnswerExpandedRow } from './TestimonyAnswerExpandedRow';
import { calculateSuspectAnswersData, filterTestimonySuspects } from './utils';

export type TestimoniesContentProps = ReturnType<typeof useTestimoniesResource>;

type RowData = TestimonyStatementCardData & { answersCount: number; incompleteCount: number };

export function TestimoniesTable({
  data,
  questions,
  suspects,
  isLoading,
  isSuccess,
  addEntryToUpdate,
}: TestimoniesContentProps) {
  const { token } = theme.useToken();
  const { queryParams, addParam } = useQueryParams();
  const [searchQuery, setSearchQuery] = useState('');
  const crossReferencesQuery = useTestimonyCrossReferences();
  const availableSuspectIds = useMemo(() => Object.keys(filterTestimonySuspects(suspects)), [suspects]);
  const totalSuspects = availableSuspectIds.length;

  const entriesRowData = useMemo(() => {
    return orderBy(
      Object.values(questions).map((entry) => {
        let answersCount = 0;
        let incompleteCount = 0;
        availableSuspectIds.forEach((id) => {
          const { complete, yesCount, noCount } = calculateSuspectAnswersData(
            id,
            entry.id,
            data[entry.id] ?? {},
          );
          if (complete) {
            answersCount += 1;
          } else if (
            (yesCount > 0 && yesCount < 4 && noCount === 0) ||
            (noCount > 0 && noCount < 4 && yesCount === 0)
          ) {
            incompleteCount += 1;
          }
        });
        return { ...entry, answersCount, incompleteCount };
      }),
      (entry) => Number(entry.id.split('-')[1]),
      'asc',
    );
  }, [questions, data, availableSuspectIds]);

  const answerCountRange = useMemo(() => {
    const initialCount = entriesRowData[0]?.answersCount ?? 0;
    return entriesRowData.reduce(
      (range, { answersCount }) => ({
        minimum: Math.min(range.minimum, answersCount),
        maximum: Math.max(range.maximum, answersCount),
      }),
      { minimum: initialCount, maximum: initialCount },
    );
  }, [entriesRowData]);

  const filteredRowData = useMemo(() => {
    if (!searchQuery.trim()) {
      return entriesRowData;
    }
    return entriesRowData.filter(
      (item) =>
        item.statement.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [entriesRowData, searchQuery]);

  const paginationProps = useTablePagination({
    total: filteredRowData.length,
    showQuickJumper: true,
    isReady: isSuccess,
  });

  const columns: TableProps<RowData>['columns'] = [
    {
      title: 'Id',
      dataIndex: 'id',
      key: 'id',
      sorter: (a, b) => Number(a.id.split('-')[1]) - Number(b.id.split('-')[1]),
    },
    {
      title: 'Question',
      dataIndex: 'statement',
      key: 'statement',
      render: (statement, record) => (
        <div>
          {statement}
          {record.deprecated && <Tag color="error">Deprecated</Tag>}
        </div>
      ),
      sorter: (a, b) => a.statement.localeCompare(b.statement),
    },
    {
      title: 'NSFW',
      dataIndex: 'nsfw',
      key: 'nsfw',
      render: (nsfw) => (nsfw ? <FireFilled style={{ color: 'hotPink' }} /> : ''),
      sorter: (a, b) => Number(a.nsfw) - Number(b.nsfw),
    },
    {
      title: 'Level',
      dataIndex: 'level',
      key: 'level',
      sorter: (a, b) => (a?.level ?? 0) - (b?.level ?? 0),
      render: (level) => (
        <Rate
          disabled
          size="small"
          value={level ?? 0}
        />
      ),
    },
    {
      title: 'Answers',
      dataIndex: 'answersCount',
      key: 'answersCount',
      sorter: (a, b) => a.answersCount - b.answersCount,
      render: (_, { answersCount, incompleteCount }) => {
        const range = answerCountRange.maximum - answerCountRange.minimum;
        const bluePercentage = range > 0 ? ((answersCount - answerCountRange.minimum) / range) * 100 : 50;
        return (
          <Tooltip title="Adult and other deck suspects with a sum of absolute answer values of at least 4 have enough answers. Incomplete is Incomplete+ plus Incomplete− from batch selection: only positive or only negative answers totaling below 4. Unanswered and mixed-polarity entries are excluded from Incomplete.">
            <Flex vertical>
              <Typography.Text>
                {answersCount}{' '}
                <Tag
                  style={
                    totalSuspects > 0
                      ? {
                          background: `color-mix(in srgb, ${token.orange1}, ${token.blue1} ${bluePercentage}%)`,
                          borderColor: `color-mix(in srgb, ${token.orange3}, ${token.blue3} ${bluePercentage}%)`,
                          color: `color-mix(in srgb, ${token.orange7}, ${token.blue7} ${bluePercentage}%)`,
                        }
                      : undefined
                  }
                >
                  {totalSuspects > 0 ? `${Math.round((answersCount / totalSuspects) * 100)}%` : 'N/A'}
                </Tag>
              </Typography.Text>
              <Typography.Text type="secondary">Incomplete: {incompleteCount}</Typography.Text>
            </Flex>
          </Tooltip>
        );
      },
    },
    {
      title: 'Info',
      dataIndex: 'alignment',
      key: 'alignment',
      render: (_, record) => {
        if (crossReferencesQuery.isError) {
          return <Typography.Text type="danger">Error loading info</Typography.Text>;
        }
        if (!crossReferencesQuery.isSuccess) {
          return <Typography.Text type="secondary">Loading...</Typography.Text>;
        }
        const testimonyRelations = crossReferencesQuery.data[record.id];
        if (!testimonyRelations) {
          return <Typography.Text type="secondary">No info</Typography.Text>;
        }

        const mbti = testimonyRelations.mbti ? testimonyRelations.mbti.related.join(', ') : 'N/A';
        const zodiac = testimonyRelations.zodiac ? testimonyRelations.zodiac.related.join(', ') : 'N/A';
        const alignment = testimonyRelations.alignment
          ? testimonyRelations.alignment.related.join(', ')
          : 'N/A';
        return (
          <Typography.Paragraph style={{ fontSize: '0.85em', marginBottom: 0 }}>
            <div>
              <strong>MBTI:</strong> {mbti}
            </div>
            <div>
              <strong>Zodiac:</strong> {zodiac}
            </div>
            <div>
              <strong>Alignment:</strong> {alignment}
            </div>
          </Typography.Paragraph>
        );
      },
    },
  ];

  const expandableProps = useTableExpandableRows<RowData>({
    maxExpandedRows: 1,
    expandedRowRender: (record) => (
      <TestimonyAnswerExpandedRow
        addEntryToUpdate={addEntryToUpdate}
        answers={data[record.id] ?? {}}
        key={record.id}
        statement={record.statement}
        suspects={suspects}
        testimonyId={record.id}
      />
    ),
    rowExpandable: () => isSuccess,
  });

  return (
    <PageContent>
      <Flex
        align="center"
        justify="space-between"
      >
        <Typography.Title
          className="my-0"
          level={4}
        >
          Suspects by Testimony
        </Typography.Title>
        <Flex
          align="center"
          gap={3}
        >
          <span style={{ whiteSpace: 'nowrap' }}>Sort by:</span>
          <Segmented
            onChange={(value) => addParam('sortSuspectsBy', value)}
            options={[
              { label: 'IDs', value: 'id' },
              { label: 'Answers', value: 'answers' },
              { label: 'New > 390', value: 'new' },
            ]}
            value={queryParams.get('sortSuspectsBy') ?? 'id'}
          />
        </Flex>
      </Flex>
      <Flex gap={6}>
        <Input
          allowClear
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search questions by text or ID..."
          prefix={<SearchOutlined />}
          style={{ width: 320 }}
          value={searchQuery}
        />
        <Tooltip title="Set random question">
          <Button
            icon={<CloudSyncOutlined />}
            onClick={() =>
              setSearchQuery(sample(Object.keys(questions).filter((q) => !questions[q].deprecated)) ?? '')
            }
          />
        </Tooltip>
      </Flex>
      <Table
        bordered
        className="full-width"
        columns={columns}
        dataSource={filteredRowData}
        expandable={expandableProps}
        loading={isLoading}
        pagination={paginationProps}
        rowKey="id"
      />
    </PageContent>
  );
}
