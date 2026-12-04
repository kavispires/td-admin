import type { TableProps } from 'antd';
import { useMemo } from 'react';
import { usePaginationQueryParams } from './usePaginationQueryParams';

/**
 * Options for configuring table pagination.
 */
type UsePaginationOptions<TData> = {
  /**
   * The data array to be paginated.
   */
  data: TData[];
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
   * The value that triggers the reset of the pagination.
   */
  resetter?: string;
  /** Whether the complete result is available, rather than a loading placeholder. */
  isReady?: boolean;
};

export function useGridPagination<TData>({
  prefix = '',
  data,
  defaultCurrent = 1,
  defaultPageSize = 64,
  pageSizeOptions = [16, 32, 64, 128],
  resetter,
  isReady = true,
}: UsePaginationOptions<TData>): {
  page: TData[];
  pagination: TableProps['pagination'];
} {
  const {
    current: currentPage,
    pageSize,
    onChange,
  } = usePaginationQueryParams({
    prefix,
    defaultCurrent,
    defaultPageSize,
    total: data.length,
    isReady,
    resetter,
  });

  const page = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return data.slice(start, end);
  }, [currentPage, pageSize, data]);

  return {
    page,
    pagination: {
      current: currentPage,
      pageSize,
      onChange,
      defaultCurrent,
      defaultPageSize,
      pageSizeOptions,
      total: data.length,
      hideOnSinglePage: true,
    },
  };
}
