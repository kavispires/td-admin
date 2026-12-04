import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { resourceQueryOptions } from '@utils/resource';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGetFirestoreDoc } from './useGetFirestoreDoc';
import { useWipeFirebaseDoc } from './useWipeFirebaseDoc';

type WipeOptions = {
  mutationFn: () => Promise<unknown>;
  onSuccess: (target: { path: string; docId: string }) => Promise<void>;
  onError: (error: Error) => void;
};
const mocks = vi.hoisted(() => ({
  mutation: vi.fn<(options: WipeOptions) => unknown>(),
  query: vi.fn<(options: { queryKey: readonly string[]; queryFn: () => Promise<unknown> }) => unknown>(),
  client: vi.fn(),
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  onSuccess: vi.fn(),
}));

vi.mock('@services/firebase', () => ({ firestore: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_firestore: unknown, path: string, docId?: string) => (docId ? `${path}/${docId}` : path),
  setDoc: mocks.setDoc,
  getDoc: mocks.getDoc,
}));
vi.mock('@utils/time', () => ({ wait: () => Promise.resolve() }));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useMutation: mocks.mutation,
  useQuery: mocks.query,
  useQueryClient: mocks.client,
}));
vi.mock('antd', () => ({
  App: { useApp: () => ({ notification: { success: mocks.success, error: mocks.error } }) },
}));

function options(path = 'tdr', docId = 'items') {
  function Harness() {
    useGetFirestoreDoc('tdr', 'items');
    useWipeFirebaseDoc({ path, docId, onSuccess: mocks.onSuccess });
    return null;
  }
  renderToStaticMarkup(createElement(Harness));
  const result = mocks.mutation.mock.calls.at(-1)?.[0];
  if (!result) throw new Error('Missing wipe mutation.');
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.client.mockReturnValue(new QueryClient());
  mocks.mutation.mockReturnValue({});
  mocks.setDoc.mockResolvedValue(undefined);
  mocks.getDoc.mockResolvedValue({ data: () => ({}) });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('staging document wiping', () => {
  it('empties only the chosen document and invalidates the cache key registered by its read hook', async () => {
    const client = new QueryClient();
    mocks.client.mockReturnValue(client);
    const mutation = options();
    const readOptions = mocks.query.mock.calls[0][0];
    const readKey = readOptions.queryKey;
    const publishedKey = resourceQueryOptions('https://assets.invalid/resources/items.json').queryKey;
    client.setQueryData(readKey, { staged: true });
    client.setQueryData(['firestore', 'tdr', 'other'], { keep: true });
    client.setQueryData(publishedKey, { published: true });
    const observer = new QueryObserver(client, { ...readOptions, staleTime: Number.POSITIVE_INFINITY });
    const unsubscribe = observer.subscribe(() => {});

    await mutation.mutationFn();
    await mutation.onSuccess({ path: 'tdr', docId: 'items' });

    expect(mocks.setDoc).toHaveBeenCalledExactlyOnceWith('tdr/items', {});
    expect(client.getQueryData(readKey)).toEqual({});
    expect(mocks.getDoc).toHaveBeenCalledOnce();
    expect(client.getQueryState(['firestore', 'tdr', 'other'])?.isInvalidated).toBe(false);
    expect(client.getQueryState(publishedKey)?.isInvalidated).toBe(false);
    expect(client.getQueryData(publishedKey)).toEqual({ published: true });
    expect(mocks.success).toHaveBeenCalledOnce();
    expect(mocks.onSuccess).toHaveBeenCalledOnce();
    unsubscribe();
    client.clear();
  });

  it('surfaces a failed write without reporting success or invalidating data', async () => {
    const mutation = options();
    const error = new Error('Write denied');
    mocks.setDoc.mockRejectedValueOnce(error);
    await expect(mutation.mutationFn()).rejects.toThrow('Write denied');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mutation.onError(error);
    expect(mocks.error).toHaveBeenCalledWith(expect.objectContaining({ description: 'Write denied' }));
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.onSuccess).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it.each([
    ['not-tdr', 'items'],
    ['data/testimonies', 'items'],
    ['tdr', ''],
    ['tdr', 'nested/items'],
    ['tdr', '..'],
  ])('rejects unsupported target %s/%s before writing', async (path, docId) => {
    const mutation = options(path, docId);
    await expect(mutation.mutationFn()).rejects.toThrow();
    expect(mocks.setDoc).not.toHaveBeenCalled();
  });

  it('distinguishes a completed wipe from a failed refresh', async () => {
    const client = new QueryClient();
    mocks.client.mockReturnValue(client);
    client.setQueryData(['firestore', 'tdr', 'items'], { old: true });
    vi.spyOn(client, 'invalidateQueries').mockRejectedValue(new Error('Read denied'));
    const mutation = options();
    await mutation.mutationFn();
    await expect(mutation.onSuccess({ path: 'tdr', docId: 'items' })).resolves.toBeUndefined();
    expect(client.getQueryData(['firestore', 'tdr', 'items'])).toEqual({});
    expect(mocks.success).toHaveBeenCalledOnce();
    expect(mocks.error).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Document tdr/items was wiped, but refresh failed' }),
    );
    expect(mocks.onSuccess).toHaveBeenCalledOnce();
    client.clear();
  });
});
