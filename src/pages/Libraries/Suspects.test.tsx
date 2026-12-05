// @vitest-environment jsdom

import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { cleanup, render, screen } from '@testing-library/react';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import Suspects from './Suspects';

const mocks = vi.hoisted(() => ({ resource: vi.fn() }));
vi.mock('@hooks/useResourceFirestoreData', () => ({ useResourceFirestoreData: mocks.resource }));
vi.mock('@components/Layout', () => ({ PageLayout: ({ children }: { children: ReactNode }) => children }));
vi.mock('@components/Layout/PageSider', () => ({ PageSider: () => null }));
vi.mock('@components/Suspects/SuspectsFilters', () => ({ SuspectsFilters: () => null }));
vi.mock('@components/Suspects/SuspectsContent', () => ({
  SuspectsContent: () => <div>Suspect analytics content</div>,
}));
afterEach(cleanup);

function query<T>(
  patch: Partial<UseResourceFirestoreDataReturnType<T>> = {},
): UseResourceFirestoreDataReturnType<T> {
  return {
    data: {},
    isLoading: false,
    isSuccess: true,
    error: null,
    firestoreData: {},
    hasFirestoreData: false,
    isSaving: false,
    save: vi.fn(),
    addEntryToUpdate: vi.fn(),
    entriesToUpdate: {},
    isDirty: false,
    ...patch,
  };
}

function setup(
  display: 'stats' | 'listing',
  core = query<SuspectCardData>(),
  extended = query<SuspectExtendedInfoData>(),
) {
  mocks.resource.mockImplementation(({ firestoreDocId }: { firestoreDocId: string }) =>
    firestoreDocId === 'suspects' ? core : extended,
  );
  return render(
    <MemoryRouter initialEntries={[`/?display=${display}`]}>
      <Suspects />
    </MemoryRouter>,
  );
}

it('shows loaded analytics even when core and extended dictionaries are empty', () => {
  setup('stats');
  expect(screen.getByText('Suspect analytics content')).toBeTruthy();
});

it('preserves listing empty-data handling', () => {
  setup('listing');
  expect(screen.queryByText('Suspect analytics content')).toBeNull();
});

it('keeps blocking errors visible instead of rendering analytics as an empty success', () => {
  setup('stats', query({ isSuccess: false, error: new Error('Resource failed') }));
  expect(screen.getByText('Resource failed')).toBeTruthy();
  expect(screen.queryByText('Suspect analytics content')).toBeNull();
});

it('keeps the existing loading spinner while analytics resources load', () => {
  const { container } = setup('stats', query({ isSuccess: false, isLoading: true }));
  expect(container.querySelector('.ant-spin-spinning')).not.toBeNull();
});
