import type { TableProps } from 'antd';
import { usePaginationQueryParams } from './usePaginationQueryParams';

/**
 * Options for configuring table pagination.
 */
type UseTablePaginationOptions = {
  /**
   * Only necessary if multiple tables are on the same page.
   */
  prefix?: string;

  /**
   * The default current page number.
   */
  defaultCurrent?: number;

  /**
   * The default number of items per page.
   */
  defaultPageSize?: number;

  /**
   * An array of available page size options.
   */
  pageSizeOptions?: number[];

  /**
   * The total number of items in the table.
   */
  total: number;

  /**
   * Whether to show the quick jumper input.
   */
  showQuickJumper?: boolean;
  /** Whether total reflects a completed result rather than a loading placeholder. */
  isReady?: boolean;
  /** Changing this value after mount resets the page. */
  resetter?: string;
};

export function useTablePagination({
  prefix = '',
  defaultCurrent = 1,
  defaultPageSize = 10,
  pageSizeOptions = [10, 20, 50, 100],
  total,
  showQuickJumper,
  isReady = true,
  resetter,
}: UseTablePaginationOptions): TableProps['pagination'] {
  const { current, pageSize, onChange } = usePaginationQueryParams({
    prefix,
    defaultCurrent,
    defaultPageSize,
    total,
    isReady,
    resetter,
  });

  return {
    current,
    pageSize,
    onChange,
    defaultCurrent,
    defaultPageSize,
    pageSizeOptions,
    total,
    hideOnSinglePage: true,
    showQuickJumper,
  };
}
