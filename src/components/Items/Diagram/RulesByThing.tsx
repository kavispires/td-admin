import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { useTablePagination } from '@hooks/useTablePagination';
import type { DailyDiagramItemData, DailyDiagramRuleData, ItemData as ItemT } from '@types';
import { composeDiagramRuleId } from '@utils/diagram-items';
import { Divider, Flex, Space, Table, type TableColumnsType, Tag, Tooltip, Typography } from 'antd';
import { useMemo } from 'react';
import { useMeasure } from 'react-use';
import { AddNewThingFlow } from './AddNewThingFlow';
import { ThingButton } from './Thing';

type RulesByThingProps = {
  /** Whether things have finished loading. */
  isReady: boolean;
  things: UseResourceFirestoreDataReturnType<DailyDiagramItemData>['data'];
  addEntryToUpdate: UseResourceFirestoreDataReturnType<DailyDiagramItemData>['addEntryToUpdate'];
  availableThings: ItemT[];
  rules: Dictionary<DailyDiagramRuleData>;
  thingsByRules: Record<string, string[]>;
  setActiveThing: React.Dispatch<React.SetStateAction<DailyDiagramItemData | null>>;
};

export function RulesByThing({
  isReady,
  things,
  addEntryToUpdate,
  availableThings,
  rules,
  setActiveThing,
}: RulesByThingProps) {
  const [ref, { width: containerWidth }] = useMeasure<HTMLDivElement>();

  const rows = useMemo(() => Object.values(things), [things]);

  const paginationProps = useTablePagination({ total: rows.length, showQuickJumper: true, isReady });

  const columns: TableColumnsType<DailyDiagramItemData> = [
    {
      title: 'ItemId',
      dataIndex: 'itemId',
      key: 'itemId',
      sorter: (a, b) => Number(a.itemId) - Number(b.itemId),
      render: (itemId: string) => <Tag>{itemId}</Tag>,
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (name: string) => <Typography.Text>{name}</Typography.Text>,
    },
    {
      title: 'Sprite',
      dataIndex: 'itemId',
      key: 'sprite',
      render: (itemId: string) => (
        <ThingButton
          key={`i-${itemId}`}
          onActivateThing={setActiveThing}
          thing={things[itemId]}
        />
      ),
    },
    {
      title: 'Rules',
      dataIndex: 'rules',
      key: 'rules',
      render: (itemRules: number[], record) => (
        <Space wrap>
          {itemRules.map(composeDiagramRuleId).map((ruleId) => (
            <Tooltip
              key={ruleId}
              title={rules[ruleId].title}
            >
              <Tag color={rules[ruleId].updatedAt > record.updatedAt ? 'red' : undefined}>{ruleId}</Tag>
            </Tooltip>
          ))}
        </Space>
      ),
    },
    {
      title: 'Count',
      dataIndex: 'rules',
      key: 'count',
      sorter: (a, b) => a.rules.length - b.rules.length,
      render: (rules: number[]) => rules.length,
    },
  ];

  const duplicatedThings = useMemo(() => {
    const dict: Dictionary<string[]> = {};

    Object.values(things).forEach((item) => {
      if (!dict[item.name]) {
        dict[item.name] = [];
      }
      dict[item.name].push(item.itemId);
    });
    return Object.values(dict).filter((ids) => ids.length > 1);
  }, [things]);

  return (
    <Space
      orientation="vertical"
      ref={ref}
    >
      <Typography.Title level={5}>
        Rules By Items <Divider orientation="vertical" /> Added: <Tag>{Object.keys(things).length}</Tag>{' '}
        Available to add <Tag>{availableThings.length}</Tag>
      </Typography.Title>

      <AddNewThingFlow
        addEntryToUpdate={addEntryToUpdate}
        allThings={things}
        availableThings={availableThings}
        rules={rules}
        width={containerWidth}
      />

      <Divider />

      <Table
        columns={columns}
        dataSource={rows}
        pagination={paginationProps}
        rowKey="itemId"
      />

      <Divider />

      <Typography.Title level={5}>Duplicated Things</Typography.Title>
      <Space wrap>
        {duplicatedThings.length === 0 && <Typography.Text>No duplicated things</Typography.Text>}
        {duplicatedThings.map((ids) => (
          <Flex
            align="center"
            key={ids[0]}
          >
            <Tag color="red">{ids.length}</Tag>
            {ids.map((itemId) => (
              <ThingButton
                key={`i-${itemId}`}
                onActivateThing={setActiveThing}
                thing={things[itemId]}
              />
            ))}
          </Flex>
        ))}
      </Space>
    </Space>
  );
}
