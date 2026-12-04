// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { type ReactNode, StrictMode } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { useQueryParams } from './useQueryParams';

afterEach(cleanup);

function router(entries: string[]) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <StrictMode>
        <MemoryRouter initialEntries={entries}>{children}</MemoryRouter>
      </StrictMode>
    );
  };
}

function useHarness(defaults?: Dictionary<string | number>) {
  return { ...useQueryParams(defaults), location: useLocation(), navigate: useNavigate() };
}

describe('useQueryParams', () => {
  it('installs all missing defaults atomically, preserving selections and replacing history', () => {
    const { result } = renderHook(() => useHarness({ language: 'pt', resourceName: 'items', page: 2 }), {
      wrapper: router(['/before', '/?language=en&keep=yes']),
    });
    expect(Object.fromEntries(result.current.queryParams)).toEqual({
      language: 'en',
      keep: 'yes',
      resourceName: 'items',
      page: '2',
    });
    act(() => result.current.navigate(-1));
    expect(result.current.location.pathname).toBe('/before');
  });

  it('does not mutate previous query snapshots and batches changes in one history entry', () => {
    const { result } = renderHook(() => useHarness(), { wrapper: router(['/?keep=yes&page=4']) });
    const snapshot = result.current.queryParams;
    act(() => result.current.addParams({ page: 2, pageSize: 64, flag: true }));
    expect(snapshot.toString()).toBe('keep=yes&page=4');
    expect(Object.fromEntries(result.current.queryParams)).toEqual({
      keep: 'yes',
      page: '2',
      pageSize: '64',
      flag: 'true',
    });
    expect(result.current.is('flag')).toBe(true);
    act(() => result.current.navigate(-1));
    expect(result.current.location.search).toBe('?keep=yes&page=4');
    act(() => result.current.navigate(1));
    expect(result.current.queryParams.get('pageSize')).toBe('64');
  });

  it('uses the same removal rules for single and batch updates without inventing a null representation', () => {
    const { result } = renderHook(() => useHarness(), {
      wrapper: router(['/?a=1&b=2&c=3&keep=yes']),
    });
    act(() => result.current.addParams({ a: undefined, b: '', c: 3, flag: false, nil: null }, { c: 3 }));
    expect(Object.fromEntries(result.current.queryParams)).toEqual({
      keep: 'yes',
      flag: 'false',
      nil: 'null',
    });
    act(() => result.current.addParam('flag', false, false));
    expect(result.current.queryParams.has('flag')).toBe(false);
    act(() => result.current.addParam('nil', ''));
    expect(result.current.queryParams.has('nil')).toBe(false);
    act(() => result.current.removeParam('keep'));
    expect(result.current.location.search).toBe('');
  });

  it('does not navigate on no-op updates or reinstall defaults after intentional removal', () => {
    const { result } = renderHook(() => useHarness({ language: 'pt' }), {
      wrapper: router(['/?language=en']),
    });
    const key = result.current.location.key;
    act(() => result.current.addParam('language', 'en'));
    expect(result.current.location.key).toBe(key);
    act(() => result.current.removeParam('language'));
    expect(result.current.queryParams.has('language')).toBe(false);
  });
});
