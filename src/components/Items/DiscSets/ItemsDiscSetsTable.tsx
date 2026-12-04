import { useCopyToClipboardFunction } from '@hooks/useCopyToClipboardFunction';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { useTableExpandableRows } from '@hooks/useTableExpandableRows';
import { useTablePagination } from '@hooks/useTablePagination';
import { useTDResource } from '@hooks/useTDResource';
import type { DailyDiscSet, ItemData as ItemT } from '@types';
import { removeDuplicates, sortItemsIds } from '@utils/array';
import type { TableProps } from 'antd';
import { Table } from 'antd';
import { DiscEditableTitleCell } from './DiscEditableTitleCell';
import { DiscItemsCell } from './DiscItemsCell';
import { ItemsDiscSetExpandedRow } from './ItemsDiscSetExpandedRow';

type ItemsDiscSetsTableProps = {
  /** Whether rows represent a completed result. */
  isReady?: boolean;
  /** Disable pagination for embedded single-set previews. */
  hidePagination?: boolean;
  rows: DailyDiscSet[];
  addEntryToUpdate: UseResourceFirestoreDataReturnType<DailyDiscSet>['addEntryToUpdate'];
};

export function ItemsDiscSetsTable({
  rows,
  addEntryToUpdate,
  isReady = true,
  hidePagination,
}: ItemsDiscSetsTableProps) {
  const itemsTypeaheadQuery = useTDResource<ItemT>('items');

  const copyToClipboard = useCopyToClipboardFunction();

  const paginationProps = useTablePagination({
    total: rows.length,
    showQuickJumper: true,
    isReady: isReady && !hidePagination,
  });

  const columns: TableProps<DailyDiscSet>['columns'] = [
    {
      title: 'Id',
      dataIndex: 'id',
      key: 'id',
      sorter: (a, b) => a.title.en.localeCompare(b.title.en),
    },
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      sorter: (a, b) => a.title.en.localeCompare(b.title.en),
      render: (title, record) => (
        <DiscEditableTitleCell
          addEntryToUpdate={addEntryToUpdate}
          disc={record}
          value={title}
        />
      ),
    },
    Table.EXPAND_COLUMN,
    {
      title: 'Items',
      dataIndex: 'itemsIds',
      key: 'itemsIds',
      render: (itemsIds: string[], record) => (
        <DiscItemsCell
          addEntryToUpdate={addEntryToUpdate}
          copyToClipboard={copyToClipboard}
          disc={record}
          itemsIds={sortItemsIds(itemsIds)}
        />
      ),
    },
    {
      title: 'Count',
      dataIndex: 'itemsIds',
      key: 'count',
      render: (itemsIds: string[]) => removeDuplicates(itemsIds).filter(Boolean).length,
    },
  ];

  const expandableProps = useTableExpandableRows<DailyDiscSet>({
    maxExpandedRows: 1,
    expandedRowRender: (record) => (
      <ItemsDiscSetExpandedRow
        addEntryToUpdate={addEntryToUpdate}
        disc={record}
      />
    ),
    rowExpandable: () => itemsTypeaheadQuery.isSuccess,
  });

  return (
    <Table
      columns={columns}
      dataSource={rows}
      expandable={expandableProps}
      pagination={hidePagination ? false : paginationProps}
      rowKey="id"
    />
  );
}
