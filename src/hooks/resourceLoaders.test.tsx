// @vitest-environment jsdom

import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import {
  fetchResourceJson,
  getResourceFilename,
  getResourceSelectionError,
  resourceQueryOptions,
} from '@utils/resource';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBaseUrl, useFirestoreConsoleUrl } from './useBaseUrl';
import { useImagesDecks } from './useImagesDecks';
import { useLoadWordLibrary } from './useLoadWordLibrary';
import { useMultiResourceState } from './useMultiResourceState';
import { useResourceState } from './useResourceState';
import { useTDResource, useTDResourceNonCollection } from './useTDResource';

const mocks = vi.hoisted(() => ({ params: new URLSearchParams(), fetch: vi.fn<typeof fetch>() }));
vi.mock('./useQueryParams', () => ({ useQueryParams: () => ({ queryParams: mocks.params }) }));

const clients: QueryClient[] = [];
function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return { client, wrapper };
}

beforeEach(() => {
  vi.stubGlobal('fetch', mocks.fetch);
  vi.stubEnv('VITE__TD_BASE_URL', 'https://assets.invalid/');
  vi.stubEnv('VITE__TD_RESOURCES', '/resources/');
  mocks.fetch.mockReset();
  mocks.params = new URLSearchParams();
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => {
    client.clear();
  });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('resource transport', () => {
  it('checks status before parsing and includes resource/status context', async () => {
    const response = new Response('missing', { status: 404, statusText: 'Not Found' });
    const json = vi.spyOn(response, 'json');
    mocks.fetch.mockResolvedValue(response);
    await expect(fetchResourceJson('https://assets.invalid/items.json')).rejects.toThrow('404 Not Found');
    expect(json).not.toHaveBeenCalled();
  });

  it('reports malformed and empty JSON instead of substituting an empty success', async () => {
    mocks.fetch.mockResolvedValueOnce(new Response('{'));
    mocks.fetch.mockResolvedValueOnce(new Response(''));
    await expect(fetchResourceJson('https://assets.invalid/broken.json')).rejects.toThrow('broken.json');
    await expect(fetchResourceJson('https://assets.invalid/empty.json')).rejects.toThrow('Invalid JSON');
  });

  it('forwards Query cancellation to fetch', async () => {
    const { client } = setup();
    let signal: AbortSignal | undefined;
    mocks.fetch.mockImplementation((_url, options) => {
      signal = options?.signal ?? undefined;
      return new Promise((_resolve, reject) =>
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))),
      );
    });
    const options = resourceQueryOptions('https://assets.invalid/items.json');
    const observer = new QueryObserver(client, options);
    const unsubscribe = observer.subscribe(() => {});
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledOnce());
    unsubscribe();
    expect(signal?.aborted).toBe(true);
  });

  it('keeps URL-keyed serialized caches separate from observer transforms and other hosts', async () => {
    const { client, wrapper } = setup();
    const raw = { first: '{"id":"a"}' };
    mocks.fetch.mockImplementation(async () => Response.json(raw));
    const { result } = renderHook(
      () =>
        useTDResource<{ id: string }, string>('items', {
          select: (data) =>
            Object.fromEntries(Object.entries(data).map(([id, value]) => [id, JSON.parse(value)])),
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ first: { id: 'a' } });
    expect(
      client.getQueryData(resourceQueryOptions('https://assets.invalid/resources/items.json').queryKey),
    ).toEqual(raw);
    await client.fetchQuery(resourceQueryOptions('https://other.invalid/resources/items.json'));
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });
});

describe('resource selection and merging', () => {
  it('keeps dual-language and already-suffixed resource filenames unchanged', () => {
    expect(getResourceFilename('items', 'pt')).toBe('items.json');
    expect(getResourceFilename('single-words', 'pt')).toBe('single-words-pt.json');
    expect(getResourceFilename('single-words-en', 'pt')).toBe('single-words-en.json');
  });

  it.each([
    { names: ['items', 'suspects', 'contenders', 'colors'], language: 'pt', message: 'at most 3' },
    { names: ['items', 'items'], language: 'pt', message: 'only once' },
    { names: ['items', '', 'suspects'], language: 'pt', message: 'Unsupported resource' },
    { names: ['not-supported'], language: 'pt', message: 'Unsupported resource' },
    { names: ['items'], language: 'es', message: 'supported resource language' },
    { names: ['single-words'], language: null, message: 'Select a language' },
  ])('rejects invalid selection before fetching: $message', ({ names, language, message }) => {
    expect(getResourceSelectionError(names, language)?.message).toContain(message);
    const { result } = renderHook(() => useMultiResourceState(names, language), setup());
    expect(result.current.error?.message).toContain(message);
    expect(result.current.hasAllData).toBe(false);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('loads dense sources with correct identity, sorting, metadata and stable merged references', async () => {
    mocks.fetch.mockImplementation(async (url) =>
      Response.json(String(url).includes('items') ? { b: { id: 'b' } } : [{ id: 'a' }]),
    );
    const { result, rerender } = renderHook(
      () => useMultiResourceState(['items', 'suspects'], null),
      setup(),
    );
    await waitFor(() => expect(result.current.hasAllData).toBe(true));
    expect(result.current.resources.map((resource) => resource.resourceName)).toEqual(['items', 'suspects']);
    expect(result.current.mergedData).toEqual([
      { id: 'a', _source: 'suspects' },
      { id: 'b', _source: 'items' },
    ]);
    const previous = result.current.mergedData;
    rerender();
    expect(result.current.mergedData).toBe(previous);
  });

  it.each([null, 'text', 1, ['word'], { bad: 2 }, [null], [[]]])(
    'rejects non-record Converter shape %j without exporting partial success',
    async (invalidData) => {
      mocks.fetch.mockImplementation(async (url) =>
        Response.json(String(url).includes('items') ? { a: { id: 'a' } } : invalidData),
      );
      const { result } = renderHook(() => useMultiResourceState(['items', 'suspects'], null), setup());
      await waitFor(() => expect(result.current.error?.message).toContain('suspects'));
      expect(result.current.hasAllData).toBe(false);
      expect(result.current.mergedData).toEqual([]);
      expect(result.current.resources[1].error?.message).toContain('suspects');
    },
  );

  it('blocks partial success after an HTTP failure and accepts empty valid collections', async () => {
    mocks.fetch.mockImplementation(async (url) =>
      String(url).includes('suspects') ? new Response('failed', { status: 500 }) : Response.json({}),
    );
    const { result, rerender } = renderHook(({ names }) => useMultiResourceState(names, null), {
      ...setup(),
      initialProps: { names: ['items', 'suspects'] },
    });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.hasAllData).toBe(false);
    expect(result.current.mergedData).toEqual([]);
    rerender({ names: ['items'] });
    await waitFor(() => expect(result.current.hasAllData).toBe(true));
    expect(result.current.mergedData).toEqual([]);
    rerender({ names: [] });
    expect(result.current.enabled).toBe(false);
    expect(result.current.hasAllData).toBe(false);
  });
});

describe('loader-specific interfaces', () => {
  it('reports unsupported single-resource URL selection and loads valid empty responses', async () => {
    mocks.params = new URLSearchParams('resourceName=unknown&language=pt');
    mocks.fetch.mockResolvedValue(Response.json({}));
    const { result, rerender } = renderHook(() => useResourceState(['items']), setup());
    expect(result.current.error?.message).toContain('Unsupported resource');
    expect(mocks.fetch).not.toHaveBeenCalled();
    mocks.params = new URLSearchParams('resourceName=items');
    rerender();
    await waitFor(() => expect(result.current.hasResponseData).toBe(true));
    expect(result.current.response).toEqual({});
  });

  it('preserves word filenames, disabled/default data, and accepts string arrays', async () => {
    mocks.fetch.mockImplementation(async () => Response.json(['hello']));
    const { result, rerender } = renderHook(({ enabled }) => useLoadWordLibrary(5, 'pt', enabled, true), {
      ...setup(),
      initialProps: { enabled: false },
    });
    expect(result.current.data).toEqual([]);
    expect(mocks.fetch).not.toHaveBeenCalled();
    rerender({ enabled: true });
    await waitFor(() => expect(result.current.hasResponseData).toBe(true));
    expect(result.current.data).toEqual(['hello']);
    expect(mocks.fetch.mock.calls[0][0]).toBe(
      'https://assets.invalid/resources/words-5-letters-selected-pt.json',
    );
  });

  it('rejects image-deck shape errors while preserving string-array and non-collection interfaces', async () => {
    mocks.fetch.mockImplementation(async () => Response.json(['not a numeric dictionary']));
    const { result } = renderHook(
      () => ({
        words: useLoadWordLibrary(5, 'pt'),
        decks: useImagesDecks(),
        native: useTDResourceNonCollection<string[]>('escape-room'),
      }),
      setup(),
    );
    await waitFor(() => expect(result.current.decks.isError).toBe(true));
    expect(result.current.words.data).toEqual(['not a numeric dictionary']);
    expect(result.current.decks.data).toEqual({});
    expect(result.current.native.data).toEqual(['not a numeric dictionary']);
  });

  it('surfaces word-library shape errors without returning an invalid success-shaped array', async () => {
    mocks.fetch.mockImplementation(async () => Response.json({ word: 'hello' }));
    const { result } = renderHook(() => useLoadWordLibrary(5, 'pt'), setup());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toContain('array of strings');
    expect(result.current.data).toEqual([]);
    expect(result.current.hasResponseData).toBe(false);
  });

  it('validates only requested configuration and returns stable builders', () => {
    vi.stubEnv('VITE__TD_IMAGES', '');
    vi.stubEnv('VITE__FIRESTORE_URL', 'https://console.invalid');
    vi.stubEnv('VITE__FIREBASE_PROJECT_ID', 'project');
    vi.stubEnv('VITE__FIRESTORE_PATH', 'firestore/data');
    const { result, rerender } = renderHook(() => ({
      assets: useBaseUrl('resources'),
      console: useFirestoreConsoleUrl(),
    }));
    const getUrl = result.current.assets.getUrl;
    const getConsoleUrl = result.current.console.getConsoleUrl;
    act(() => rerender());
    expect(result.current.assets.getUrl).toBe(getUrl);
    expect(result.current.console.getConsoleUrl).toBe(getConsoleUrl);
    expect(getConsoleUrl('tdr/items')).toBe(
      'https://console.invalid/project/firestore/databases/-default-/data/~2Ftdr~2Fitems',
    );
  });
});
