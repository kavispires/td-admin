// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGenerativeContent } from './useGenerativeContent';

const mocks = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock('@services/aiGenerator', () => ({ fetchGenerativeContent: mocks.generate }));
afterEach(cleanup);

describe('AI mutation failures', () => {
  it('normalizes asynchronous non-Error rejections for the existing error UI', async () => {
    mocks.generate.mockRejectedValueOnce('Provider unavailable');
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: 0 } } });
    const wrapper = ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(useGenerativeContent, { wrapper });
    act(() => result.current.mutate('test prompt'));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('Provider unavailable');
    client.clear();
  });
});
