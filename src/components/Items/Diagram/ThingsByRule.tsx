import { CopyToClipboardButton } from '@components/CopyToClipboardButton';
import { useQueryParams } from '@hooks/useQueryParams';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { useTablePagination } from '@hooks/useTablePagination';
import type { DailyDiagramItemData, DailyDiagramRuleData, ItemData as ItemT } from '@types';
import { parseDiagramRuleId } from '@utils/diagram-items';
import { Divider, Flex, Rate, Space, Switch, Table, type TableColumnsType, Tag, Typography } from 'antd';
import { useMemo } from 'react';
import { AddNewThingFlow } from './AddNewThingFlow';
import { ThingButton } from './Thing';

type ThingsByRuleProps = {
  /** Whether things and rules have finished loading. */
  isReady: boolean;
  things: UseResourceFirestoreDataReturnType<DailyDiagramItemData>['data'];
  addEntryToUpdate: UseResourceFirestoreDataReturnType<DailyDiagramItemData>['addEntryToUpdate'];
  availableThings: ItemT[];
  rules: Dictionary<DailyDiagramRuleData>;
  thingsByRules: Record<string, string[]>;
  setActiveThing: React.Dispatch<React.SetStateAction<DailyDiagramItemData | null>>;
  containerWidth: number;
};

export function ThingsByRule({
  isReady,
  things,
  addEntryToUpdate,
  availableThings,
  rules,
  thingsByRules,
  setActiveThing,
  containerWidth,
}: ThingsByRuleProps) {
  const { is, addParam } = useQueryParams();

  const rows = useMemo(
    () =>
      Object.values(rules).map((r) => ({
        ...r,
        thingsCount: thingsByRules[r.id].length,
      })),
    [rules, thingsByRules],
  );

  const paginationProps = useTablePagination({ total: rows.length, showQuickJumper: true, isReady });

  const stats = useMemo(() => {
    const quantities = Object.values(thingsByRules).map((things) => things.length);

    return {
      maxThings: Math.max(...quantities),
      minThings: Math.min(...quantities),
      averageThings: Math.round(
        Object.values(thingsByRules).reduce((sum, things) => sum + things.length, 0) /
          Object.keys(thingsByRules).length,
      ),
    };
  }, [thingsByRules]);

  const columns: TableColumnsType<DailyDiagramRuleData & { thingsCount: number }> = [
    {
      title: 'Id',
      dataIndex: 'id',
      key: 'id',
      sorter: (a, b) => parseDiagramRuleId(a.id) - parseDiagramRuleId(b.id),
      render: (title: string) => <Typography.Text>{title}</Typography.Text>,
    },
    {
      title: 'Rule',
      dataIndex: 'title',
      key: 'title',
      sorter: (a, b) => a.title.localeCompare(b.title),
      render: (title: string) => <Typography.Text>{title}</Typography.Text>,
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      sorter: (a, b) => a.type.localeCompare(b.type),
    },
    {
      title: 'Method',
      dataIndex: 'method',
      key: 'method',
      sorter: (a, b) => a.method.localeCompare(b.method),
    },
    {
      title: 'Things',
      dataIndex: 'thingsCount',
      key: 'thingsCount',
      render: (thingsCount: number, record) => (
        <Space size="small">
          <Tag>{thingsCount}</Tag>
          {is('showThings') ? (
            <Space
              size="small"
              wrap
            >
              {thingsByRules[record.id].slice(0, 20).map((itemId) => (
                <ThingButton
                  key={`${record.id}-${itemId}`}
                  onActivateThing={setActiveThing}
                  thing={things[itemId]}
                />
              ))}
              {thingsByRules[record.id].length > 20 && (
                <Typography.Text>+{thingsCount - 20} more</Typography.Text>
              )}
            </Space>
          ) : (
            <Space
              size="small"
              wrap
            >
              {thingsByRules[record.id].slice(0, 5).map((itemId) => (
                <ThingButton
                  key={`${record.id}-${itemId}`}
                  onActivateThing={setActiveThing}
                  thing={things[itemId]}
                />
              ))}
              {thingsByRules[record.id].length > 5 && (
                <Typography.Text>+{thingsCount - 5} more</Typography.Text>
              )}
            </Space>
          )}
        </Space>
      ),
      sorter: (a, b) => a.thingsCount - b.thingsCount,
    },
    {
      title: 'Level',
      dataIndex: 'level',
      key: 'level',
      sorter: (a, b) => a.level - b.level,
      render: (level: number) => (
        <Rate
          count={3}
          disabled
          value={level}
        />
      ),
    },
  ];

  return (
    <Space orientation="vertical">
      <Flex
        align="center"
        gap={12}
        justify="space-between"
      >
        <Typography.Title level={4}>
          Things By Rule (Added: {Object.keys(things).length} | {availableThings.length}){' '}
        </Typography.Title>
        <CopyToClipboardButton
          content={() => Date.now().toString()}
          shape="default"
        >
          Now
        </CopyToClipboardButton>
      </Flex>

      <Space
        separator={<Divider orientation="vertical" />}
        wrap
      >
        <AddNewThingFlow
          addEntryToUpdate={addEntryToUpdate}
          allThings={things}
          availableThings={availableThings}
          rules={rules}
          width={containerWidth}
        />

        <Typography.Text strong>
          Average Things: <Tag>{stats.averageThings}</Tag>
        </Typography.Text>

        <Typography.Text strong>
          Max Things: <Tag>{stats.maxThings}</Tag>
        </Typography.Text>

        <Typography.Text strong>
          Min Things: <Tag>{stats.minThings}</Tag>
        </Typography.Text>

        <Switch
          checked={is('showThings')}
          checkedChildren="Hide things"
          onChange={(e) => addParam('showThings', e)}
          unCheckedChildren="Show things"
        />
      </Space>

      <Table
        columns={columns}
        dataSource={rows}
        pagination={paginationProps}
      />
    </Space>
  );
}
