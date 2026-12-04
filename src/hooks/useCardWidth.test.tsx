// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCardWidth } from './useCardWidth';

const mocks = vi.hoisted(() => ({ width: 1000, ref: vi.fn() }));
vi.mock('react-use', () => ({ useMeasure: () => [mocks.ref, { width: mocks.width }] }));
afterEach(() => {
  cleanup();
  mocks.width = 1000;
});

describe('measured card widths', () => {
  it('responds to container resizing while preserving bounds and the measurement ref', () => {
    const { result, rerender } = renderHook(() => useCardWidth(4));
    expect(result.current).toEqual([218, mocks.ref]);
    mocks.width = 0;
    rerender();
    expect(result.current[0]).toBe(120);
    mocks.width = 4000;
    rerender();
    expect(result.current[0]).toBe(300);
  });

  it.each([0, -1, Number.POSITIVE_INFINITY, Number.NaN, 1.5])(
    'rejects invalid quantities: %s',
    (quantity) => {
      expect(() => renderHook(() => useCardWidth(quantity))).toThrow('positive finite integer');
    },
  );

  it('rejects contradictory width bounds instead of silently ignoring the minimum', () => {
    expect(() => renderHook(() => useCardWidth(2, { minWidth: 500, maxWidth: 300 }))).toThrow(
      'minWidth <= maxWidth',
    );
  });
});
