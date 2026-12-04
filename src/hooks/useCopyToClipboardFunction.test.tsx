// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCopyToClipboardFunction } from './useCopyToClipboardFunction';

const mocks = vi.hoisted(() => ({
  state: { value: undefined as string | undefined, error: undefined as Error | undefined },
  copy: vi.fn(),
  message: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));
vi.mock('react-use', () => ({ useCopyToClipboard: () => [mocks.state, mocks.copy] }));
vi.mock('antd', () => ({ App: { useApp: () => ({ message: mocks.message }) } }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.state = { value: undefined, error: undefined };
});
afterEach(cleanup);

describe('clipboard feedback', () => {
  it('reports an error rather than success when the library includes both value and error', () => {
    mocks.state = { value: 'copied text', error: new Error('Permission denied') };
    const { result } = renderHook(useCopyToClipboardFunction);
    expect(result.current).toBe(mocks.copy);
    expect(mocks.message.error).toHaveBeenCalledWith('Could not copy to clipboard: Permission denied');
    expect(mocks.message.success).not.toHaveBeenCalled();
    expect(mocks.message.info).not.toHaveBeenCalled();
  });

  it('does not expose full long values in successful notifications', () => {
    const value = 'a'.repeat(100);
    mocks.state = { value, error: undefined };
    renderHook(useCopyToClipboardFunction);
    expect(mocks.message.info).toHaveBeenCalledOnce();
    expect(mocks.message.info.mock.calls[0][0]).not.toContain(value);
  });
});
