import type { ExpandableConfig } from 'antd/es/table/interface';
import { useEffect, useState } from 'react';

type UseTableExpandableRowsOptions<TRecord extends { id: string }> = {
  /**
   * The maximum number of expanded rows; omitted means unrestricted expansion.
   * To make sure only one row is expanded at a time, set this to 1.
   */
  maxExpandedRows?: number;
} & Omit<
  ExpandableConfig<TRecord>,
  'expandedRowKeys' | 'defaultExpandedRowKeys' | 'defaultExpandAllRows' | 'onExpand' | 'onExpandedRowsChange'
>;

/** Owns expansion state; controlled and default expansion options are intentionally unsupported. */
export function useTableExpandableRows<TRecord extends { id: string }>({
  maxExpandedRows,
  rowExpandable,
  ...expandable
}: UseTableExpandableRowsOptions<TRecord>): ExpandableConfig<TRecord> {
  if (
    maxExpandedRows !== undefined &&
    (!Number.isFinite(maxExpandedRows) || !Number.isInteger(maxExpandedRows) || maxExpandedRows <= 0)
  ) {
    throw new RangeError('maxExpandedRows must be a positive finite integer.');
  }
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);

  useEffect(() => {
    if (maxExpandedRows === undefined) return;
    setExpandedRowKeys((keys) => (keys.length > maxExpandedRows ? keys.slice(-maxExpandedRows) : keys));
  }, [maxExpandedRows]);

  const onExpand = (expanded: boolean, record: TRecord) => {
    setExpandedRowKeys((keys) => {
      const remaining = keys.filter((key) => key !== record.id);
      if (!expanded) return remaining;
      const nextKeys = [...remaining, record.id];
      return maxExpandedRows === undefined ? nextKeys : nextKeys.slice(-maxExpandedRows);
    });
  };

  return {
    ...expandable,
    expandedRowKeys,
    rowExpandable: rowExpandable ?? (() => true),
    onExpand,
  };
}
