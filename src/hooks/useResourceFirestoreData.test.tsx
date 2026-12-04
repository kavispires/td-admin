// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useResourceFirestoreData } from './useResourceFirestoreData';
import { useWipeFirebaseDoc } from './useWipeFirebaseDoc';

const mocks = vi.hoisted(() => ({
  updateDoc: vi.fn(),
  setDoc: vi.fn(),
  getDoc: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  publishedReady: true,
}));
vi.mock('@services/firebase', () => ({ firestore: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_firestore: unknown, path: string, docId?: string) => (docId ? `${path}/${docId}` : path),
  getDoc: mocks.getDoc,
  updateDoc: mocks.updateDoc,
  setDoc: mocks.setDoc,
}));
vi.mock('antd', () => ({
  App: { useApp: () => ({ notification: mocks }) },
}));
vi.mock('./useTDResource', () => ({
  useTDResource: () => ({
    data: { a: { id: 'a', text: 'saved', updatedAt: 1 } },
    isSuccess: mocks.publishedReady,
    isLoading: !mocks.publishedReady,
    error: null,
  }),
}));

type Entry = { id: string; text: string; updatedAt: number };
const saved: Entry = { id: 'a', text: 'saved', updatedAt: 1 };
const edited: Entry = { ...saved, text: 'edited' };
let serverData: Dictionary<unknown>;
const clients: QueryClient[] = [];

function setup(serialize = true, initial: Dictionary<unknown> | null = {}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Number.POSITIVE_INFINITY, gcTime: Number.POSITIVE_INFINITY },
      mutations: { retry: false, gcTime: 0 },
    },
  });
  clients.push(client);
  client.setQueryData(['firestore', 'tdr', 'items'], initial);
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    ({ docId }) =>
      useResourceFirestoreData<Entry>({
        tdrResourceName: 'items',
        firestoreDocId: docId,
        serialize,
      }),
    { wrapper, initialProps: { docId: 'items' } },
  );
  return { ...hook, client, wrapper };
}

function holdWrite() {
  let finish = () => {};
  let fail = (_error: Error) => {};
  const gate = new Promise<void>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  mocks.updateDoc.mockImplementation(async (_path: string, payload: Dictionary<unknown>) => {
    await gate;
    serverData = { ...serverData, ...payload };
  });
  return { finish, fail };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.publishedReady = true;
  serverData = {};
  mocks.getDoc.mockImplementation(async () => ({ data: () => serverData }));
  mocks.updateDoc.mockImplementation(async (_path: string, payload: Dictionary<unknown>) => {
    serverData = { ...serverData, ...payload };
  });
  mocks.setDoc.mockResolvedValue(undefined);
});

it('refreshes only the wiped document when the control changes targets during its write', async () => {
  let finish = () => {};
  mocks.setDoc.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const { client, wrapper } = setup();
  client.setQueryData(['firestore', 'tdr', 'other'], { keep: true });
  const wipe = renderHook(({ docId }) => useWipeFirebaseDoc({ path: 'tdr', docId }), {
    wrapper,
    initialProps: { docId: 'items' },
  });
  act(() => wipe.result.current.mutate());
  await waitFor(() => expect(mocks.setDoc).toHaveBeenCalledOnce());
  wipe.rerender({ docId: 'other' });
  await act(async () => finish());
  await waitFor(() => expect(wipe.result.current.isPending).toBe(false));
  expect(mocks.setDoc).toHaveBeenCalledWith('tdr/items', {});
  expect(client.getQueryData(['firestore', 'tdr', 'other'])).toEqual({ keep: true });
  expect(client.getQueryData(['firestore', 'tdr', 'items'])).toEqual({});
  expect(mocks.success).toHaveBeenCalledWith(
    expect.objectContaining({ title: 'Document tdr/items wiped successfully' }),
  );
});
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});

describe('resource drafts and snapshot saves', () => {
  it('uses the staged baseline without exposing mutable cache entries to editors', () => {
    const staged = { ...saved, text: 'staged' };
    const { result, client } = setup(false, { a: staged });
    expect(result.current.data.a.text).toBe('staged');
    act(() => result.current.addEntryToUpdate('a', { ...staged, updatedAt: 50 }));
    expect(result.current.isDirty).toBe(false);
    result.current.data.a.text = 'mutated editor view';
    expect(client.getQueryData(['firestore', 'tdr', 'items'])).toEqual({ a: staged });
    expect(staged.text).toBe('staged');
  });

  it('surfaces malformed staging entries instead of enabling saves over invalid data', () => {
    const { result } = setup(true, { a: 'not JSON' });
    expect(result.current.isSuccess).toBe(false);
    expect(result.current.error).toBeInstanceOf(Error);
    act(() => result.current.save());
    expect(mocks.updateDoc).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Load the resource successfully before saving' }),
    );
  });

  it('does not treat a later staging decode failure as a usable fresh snapshot', async () => {
    const { result, client } = setup(true, { a: JSON.stringify(saved) });
    expect(result.current.isSuccess).toBe(true);
    act(() => client.setQueryData(['firestore', 'tdr', 'items'], { a: 'broken JSON' }));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect(result.current.isSuccess).toBe(false);
    act(() => result.current.save());
    expect(mocks.updateDoc).not.toHaveBeenCalled();
  });

  it('does not mark unchanged values dirty and removes reverted drafts', () => {
    const { result } = setup();
    act(() => result.current.addEntryToUpdate('a', { ...saved, updatedAt: 99 }));
    expect(result.current.isDirty).toBe(false);
    act(() => result.current.addEntryToUpdate('a', edited));
    expect(result.current.isDirty).toBe(true);
    act(() => result.current.addEntryToUpdate('a', saved));
    expect(result.current.isDirty).toBe(false);
  });

  it('keeps loaded data visible while a save is pending', async () => {
    const write = holdWrite();
    const { result } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.isSaving).toBe(true));
    expect(result.current.data.a.text).toBe('edited');
    expect(result.current.isSuccess).toBe(true);
    await act(async () => write.finish());
  });

  it('preserves new entries added after the submitted snapshot', async () => {
    const write = holdWrite();
    const { result } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    act(() => result.current.addEntryToUpdate('b', { ...saved, id: 'b' }));
    await act(async () => write.finish());
    await waitFor(() => expect(result.current.isSaving).toBe(false));
    expect(result.current.entriesToUpdate.b.id).toBe('b');
    expect(result.current.isDirty).toBe(true);
  });

  it('keeps a later edit to the same entry while caching the submitted wire value', async () => {
    const write = holdWrite();
    const { result, client } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    act(() => result.current.addEntryToUpdate('a', { ...edited, text: 'newer' }));
    await act(async () => write.finish());
    await waitFor(() => expect(result.current.isSaving).toBe(false));
    expect(result.current.data.a.text).toBe('newer');
    expect(result.current.entriesToUpdate.a.text).toBe('newer');
    const raw = client.getQueryData<Dictionary<string>>(['firestore', 'tdr', 'items']);
    expect(JSON.parse(raw?.a ?? '{}').text).toBe('edited');
  });

  it('retains a revert as a compensating draft after its earlier edit is saved', async () => {
    const write = holdWrite();
    const { result } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    act(() => result.current.addEntryToUpdate('a', saved));
    await act(async () => write.finish());
    await waitFor(() => expect(result.current.isSaving).toBe(false));
    expect(result.current.data.a.text).toBe('saved');
    expect(result.current.isDirty).toBe(true);
    expect(result.current.entriesToUpdate.a.text).toBe('saved');
  });

  it('does not drop the submitted value when it is reselected during an in-flight write', async () => {
    const write = holdWrite();
    const { result } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    act(() => result.current.addEntryToUpdate('a', { ...edited, text: 'temporary' }));
    act(() => result.current.addEntryToUpdate('a', edited));
    expect(result.current.data.a.text).toBe('edited');
    await act(async () => write.fail(new Error('Write denied')));
    await waitFor(() => expect(result.current.isSaving).toBe(false));
    expect(result.current.data.a.text).toBe('edited');
    expect(result.current.isDirty).toBe(true);
  });

  it('does not leave a compensating revert dirty if the original write fails', async () => {
    const write = holdWrite();
    const { result } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    act(() => result.current.addEntryToUpdate('a', saved));
    expect(result.current.isDirty).toBe(true);
    await act(async () => write.fail(new Error('Write denied')));
    await waitFor(() => expect(result.current.isSaving).toBe(false));
    expect(result.current.data.a.text).toBe('saved');
    expect(result.current.isDirty).toBe(false);
  });

  it('caches native entries without serializing them and acknowledges matching drafts', async () => {
    const { result, client } = setup(false);
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(result.current.isDirty).toBe(false));
    expect(result.current.data.a.text).toBe('edited');
    expect(client.getQueryData(['firestore', 'tdr', 'items'])).toEqual({
      a: expect.objectContaining({ text: 'edited' }),
    });
  });

  it('keeps the acknowledged data visible if only the post-write refresh fails', async () => {
    mocks.getDoc.mockRejectedValue(new Error('Read unavailable'));
    const { result, client } = setup();
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'items refresh failed; showing cached data' }),
      ),
    );
    expect(result.current.data.a.text).toBe('edited');
    expect(result.current.isDirty).toBe(false);
    expect(result.current.isSuccess).toBe(true);
    expect(result.current.error).toBeNull();
    expect(client.getQueryState(['firestore', 'tdr', 'items'])?.status).toBe('error');
    expect(mocks.success).toHaveBeenCalledOnce();
  });

  it('retains drafts when JSON serialization fails before the SDK write', async () => {
    const { result } = setup();
    const circular: Entry & { self?: unknown } = { ...edited };
    circular.self = circular;
    act(() => result.current.addEntryToUpdate('a', circular));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.updateDoc).not.toHaveBeenCalled();
    expect(result.current.isDirty).toBe(true);
    expect(result.current.data.a.text).toBe('edited');
  });

  it('surfaces an update-only missing-document failure without losing drafts', async () => {
    mocks.updateDoc.mockRejectedValue(new Error('Document does not exist'));
    const { result } = setup(true, null);
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledWith(
        expect.objectContaining({ description: 'Document does not exist' }),
      ),
    );
    expect(result.current.isDirty).toBe(true);
    expect(result.current.data.a.text).toBe('edited');
  });

  it('blocks empty, unready, and same-tick duplicate saves', async () => {
    const write = holdWrite();
    const { result, rerender } = setup();
    act(() => result.current.save());
    expect(mocks.info).toHaveBeenCalledOnce();
    mocks.publishedReady = false;
    rerender({ docId: 'items' });
    act(() => result.current.save());
    expect(mocks.error).toHaveBeenCalledOnce();
    mocks.publishedReady = true;
    rerender({ docId: 'items' });
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => {
      result.current.save();
      result.current.save();
    });
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    expect(mocks.warning).toHaveBeenCalledOnce();
    await act(async () => write.finish());
  });

  it('does not clear another document draft when the old document finishes saving', async () => {
    const write = holdWrite();
    const { result, client, rerender } = setup();
    client.setQueryData(['firestore', 'tdr', 'other'], {});
    act(() => result.current.addEntryToUpdate('a', edited));
    act(() => result.current.save());
    await waitFor(() => expect(mocks.updateDoc).toHaveBeenCalledOnce());
    rerender({ docId: 'other' });
    act(() => result.current.addEntryToUpdate('b', { ...edited, id: 'b' }));
    await act(async () => write.finish());
    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
    expect(result.current.entriesToUpdate.b.id).toBe('b');
    expect(client.getQueryData(['firestore', 'tdr', 'other'])).toEqual({});
    expect(client.getQueryData(['firestore', 'tdr', 'items'])).toHaveProperty('a');
  });
});
