import { CloudSyncOutlined, FireFilled, SearchOutlined } from '@ant-design/icons';
import { PageContent } from '@components/Common/PageContent';
import type { useTestimoniesResource } from '@components/Testimonies/hooks/useTestimoniesResource';
import { useQueryParams } from '@hooks/useQueryParams';
import { useTableExpandableRows } from '@hooks/useTableExpandableRows';
import { useTablePagination } from '@hooks/useTablePagination';
import { useTDResource } from '@hooks/useTDResource';
import type { TestimonyStatementCardData, TestimonyStatementExtendedInfoData } from '@types';
import { RESOURCES_NAMES } from '@utils/resources-list';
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
} from 'antd';
import { orderBy, sample } from 'lodash';
import { useMemo, useState } from 'react';
import { TestimonyAnswerExpandedRow } from './TestimonyAnswerExpandedRow';

export type TestimoniesContentProps = ReturnType<typeof useTestimoniesResource>;

type RowData = TestimonyStatementCardData & { answersCount: number };

export function TestimoniesTable({
  data,
  questions,
  suspects,
  isLoading,
  isSuccess,
  addEntryToUpdate,
}: TestimoniesContentProps) {
  const { queryParams, addParam } = useQueryParams();
  const [searchQuery, setSearchQuery] = useState('');
  // Get Testimonies Extended Info
  const testimoniesExtendedInfoQuery = useTDResource<TestimonyStatementExtendedInfoData>(
    RESOURCES_NAMES.TESTIMONIES_EXTENDED_INFO,
  );
  const testimoniesExtendedData = testimoniesExtendedInfoQuery.data ?? {};

  // biome-ignore lint/correctness/useExhaustiveDependencies: don't recalculate unless questions change
  const entriesRowData = useMemo(() => {
    return orderBy(
      Object.values(questions).map((entry) => ({
        ...entry,
        answersCount: Object.values(data[entry.id] ?? {}).length,
      })),
      (entry) => Number(entry.id.split('-')[1]),
      'asc',
    );
  }, [questions]);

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
    },
    {
      title: 'Info',
      dataIndex: 'alignment',
      key: 'alignment',
      render: (_, record) => {
        if (testimoniesExtendedInfoQuery.isLoading) {
          return <Typography.Text type="secondary">Loading...</Typography.Text>;
        }
        if (testimoniesExtendedInfoQuery.isError) {
          return <Typography.Text type="danger">Error loading info</Typography.Text>;
        }
        const testimonyExtendedData = testimoniesExtendedData[record.id];
        if (!testimonyExtendedData) {
          return <Typography.Text type="secondary">No info</Typography.Text>;
        }

        const mbti = testimonyExtendedData.mbti ? testimonyExtendedData.mbti.related.join(', ') : 'N/A';
        const zodiac = testimonyExtendedData.zodiac ? testimonyExtendedData.zodiac.related.join(', ') : 'N/A';
        const alignment = testimonyExtendedData.alignment
          ? testimonyExtendedData.alignment.related.join(', ')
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
              { label: 'New > 200', value: 'new' },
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
