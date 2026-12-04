// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGridPagination } from './useGridPagination';
import { useTablePagination } from './useTablePagination';

const warning = vi.hoisted(() => vi.fn());
const message = { warning };
vi.mock('antd', () => ({ App: { useApp: () => ({ message }) } }));

afterEach(cleanup);
beforeEach(() => warning.mockClear());

function router(entries: string[]) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <MemoryRouter initialEntries={entries}>{children}</MemoryRouter>;
  };
}

function useGrid(options: Parameters<typeof useGridPagination<number>>[0]) {
  const { page, pagination } = useGridPagination(options);
  if (!pagination) throw new Error('Expected pagination.');
  return { page, pagination, location: useLocation(), navigate: useNavigate() };
}

function useTable(options: Parameters<typeof useTablePagination>[0]) {
  const pagination = useTablePagination(options);
  if (!pagination) throw new Error('Expected pagination.');
  return { pagination, location: useLocation(), navigate: useNavigate() };
}

const rows = Array.from({ length: 60 }, (_, index) => index);

describe('shared URL pagination', () => {
  it('preserves the initial prefixed grid deep link even with an initial resetter', () => {
    const { result } = renderHook(
      () => useGrid({ data: rows, prefix: 'grid', defaultPageSize: 10, resetter: 'all' }),
      { wrapper: router(['/?gridpage=3&gridpageSize=10&keep=yes']) },
    );
    expect(result.current.pagination.current).toBe(3);
    expect(result.current.page).toEqual(rows.slice(20, 30));
    expect(result.current.location.search).toBe('?gridpage=3&gridpageSize=10&keep=yes');
  });

  it('resets only on an actual resetter change and immediately slices using the configured default', () => {
    const { result, rerender } = renderHook(
      ({ resetter }) => useGrid({ data: rows, defaultPageSize: 10, defaultCurrent: 2, resetter }),
      { initialProps: { resetter: 'all' }, wrapper: router(['/?page=4&keep=yes']) },
    );
    expect(result.current.page).toEqual(rows.slice(30, 40));
    rerender({ resetter: 'filtered' });
    expect(result.current.pagination.current).toBe(2);
    expect(result.current.page).toEqual(rows.slice(10, 20));
    expect(result.current.location.search).toBe('?keep=yes');
  });

  it('does not discard a loading deep link and clamps only when the result is complete', () => {
    const { result, rerender } = renderHook(
      ({ data, isReady }) => useGrid({ data, isReady, defaultPageSize: 10 }),
      { initialProps: { data: [] as number[], isReady: false }, wrapper: router(['/?page=4']) },
    );
    expect(result.current.pagination.current).toBe(4);
    expect(result.current.location.search).toBe('?page=4');
    rerender({ data: rows, isReady: true });
    expect(result.current.page).toEqual(rows.slice(30, 40));
    rerender({ data: rows.slice(0, 15), isReady: true });
    expect(result.current.pagination.current).toBe(2);
    expect(result.current.page).toEqual(rows.slice(10, 15));
    rerender({ data: [], isReady: true });
    expect(result.current.pagination.current).toBe(1);
    expect(result.current.location.search).toBe('');
  });

  it.each(['0', '-1', '1.5', 'Infinity', 'NaN', 'invalid', ''])(
    'replaces invalid table page and size %j once with feedback',
    (value) => {
      const { result, rerender } = renderHook(() => useTable({ total: 100 }), {
        wrapper: router(['/before', `/?page=${value}&pageSize=${value}&keep=yes`]),
      });
      expect(result.current.pagination.current).toBe(1);
      expect(result.current.pagination.pageSize).toBe(10);
      expect(result.current.location.search).toBe('?keep=yes');
      expect(warning).toHaveBeenCalledOnce();
      rerender();
      expect(warning).toHaveBeenCalledOnce();
      act(() => result.current.navigate(-1));
      expect(result.current.location.pathname).toBe('/before');
    },
  );

  it('accepts valid page sizes outside the dropdown options without imposing a maximum', () => {
    const { result } = renderHook(() => useTable({ total: 100000 }), {
      wrapper: router(['/?page=2&pageSize=12345']),
    });
    expect(result.current.pagination.current).toBe(2);
    expect(result.current.pagination.pageSize).toBe(12345);
    expect(warning).not.toHaveBeenCalled();
  });

  it('updates page size and page atomically, retaining normal Back and Forward history', () => {
    const { result } = renderHook(() => useTable({ total: 100 }), { wrapper: router(['/?page=5&keep=yes']) });
    act(() => result.current.pagination.onChange?.(5, 50));
    expect(result.current.location.search).toBe('?keep=yes&pageSize=50');
    expect(result.current.pagination.current).toBe(1);
    act(() => result.current.navigate(-1));
    expect(result.current.pagination.current).toBe(5);
    expect(result.current.pagination.pageSize).toBe(10);
    act(() => result.current.navigate(1));
    expect(result.current.pagination.pageSize).toBe(50);
    act(() => result.current.pagination.onChange?.(2, 50));
    expect(result.current.pagination.current).toBe(2);
  });

  it('preserves historical filter/page combinations on Back and Forward', () => {
    const { result } = renderHook(
      () => {
        const location = useLocation();
        return useGrid({
          data: rows,
          defaultPageSize: 10,
          resetter: new URLSearchParams(location.search).get('filter') ?? 'all',
        });
      },
      { wrapper: router(['/?page=3&filter=first', '/?page=4&filter=second']) },
    );
    act(() => result.current.navigate(-1));
    expect(result.current.pagination.current).toBe(3);
    expect(result.current.page).toEqual(rows.slice(20, 30));
    act(() => result.current.navigate(1));
    expect(result.current.pagination.current).toBe(4);
  });

  it('keeps table deep links until totals are ready, including a completed empty result', () => {
    const { result, rerender } = renderHook(({ isReady }) => useTable({ total: 0, isReady }), {
      initialProps: { isReady: false },
      wrapper: router(['/?page=4']),
    });
    expect(result.current.pagination.current).toBe(4);
    rerender({ isReady: true });
    expect(result.current.pagination.current).toBe(1);
    expect(result.current.location.search).toBe('');
  });

  it('does not let an embedded preview clamp the main listing page', () => {
    const { result } = renderHook(
      () => {
        useTablePagination({ total: 1, isReady: false });
        return useTable({ total: 100, isReady: true });
      },
      { wrapper: router(['/?page=4']) },
    );
    expect(result.current.pagination.current).toBe(4);
    expect(result.current.location.search).toBe('?page=4');
  });

  it('corrects an invalid page without changing a valid size or unrelated parameters', () => {
    const { result } = renderHook(() => useTable({ total: 100 }), {
      wrapper: router(['/?page=-4&pageSize=25&keep=yes']),
    });
    expect(result.current.pagination.current).toBe(1);
    expect(result.current.pagination.pageSize).toBe(25);
    expect(result.current.location.search).toBe('?pageSize=25&keep=yes');
  });
});
