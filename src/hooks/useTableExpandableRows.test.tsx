// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useTableExpandableRows } from './useTableExpandableRows';

afterEach(cleanup);

describe('useTableExpandableRows', () => {
  it('supports unrestricted expansion, deduplicates IDs, and collapses only the requested row', () => {
    const { result } = renderHook(() => useTableExpandableRows({}));
    act(() => {
      result.current.onExpand?.(true, { id: 'a' });
      result.current.onExpand?.(true, { id: 'b' });
      result.current.onExpand?.(true, { id: 'a' });
      result.current.onExpand?.(true, { id: 'c' });
    });
    expect(result.current.expandedRowKeys).toEqual(['b', 'a', 'c']);
    act(() => result.current.onExpand?.(false, { id: 'a' }));
    expect(result.current.expandedRowKeys).toEqual(['b', 'c']);
  });

  it('retains the newest rows across rapid expansion and limit changes', () => {
    const { result, rerender } = renderHook(
      ({ maxExpandedRows }) => useTableExpandableRows({ maxExpandedRows }),
      { initialProps: { maxExpandedRows: 2 } },
    );
    act(() => {
      result.current.onExpand?.(true, { id: 'a' });
      result.current.onExpand?.(true, { id: 'b' });
      result.current.onExpand?.(true, { id: 'c' });
    });
    expect(result.current.expandedRowKeys).toEqual(['b', 'c']);
    rerender({ maxExpandedRows: 1 });
    expect(result.current.expandedRowKeys).toEqual(['c']);
    act(() => result.current.onExpand?.(true, { id: 'a' }));
    expect(result.current.expandedRowKeys).toEqual(['a']);
    act(() => result.current.onExpand?.(false, { id: 'a' }));
    expect(result.current.expandedRowKeys).toEqual([]);
  });

  it.each([0, -1, 1.5, Number.POSITIVE_INFINITY, Number.NaN])(
    'rejects invalid limits: %s',
    (maxExpandedRows) => {
      expect(() => renderHook(() => useTableExpandableRows({ maxExpandedRows }))).toThrow(RangeError);
    },
  );
});
