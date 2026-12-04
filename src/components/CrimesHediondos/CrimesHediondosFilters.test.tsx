import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import type { CrimeSceneTileData, CrimesHediondosCardData } from '@types';
import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import type { SaveButton } from '../Common/SaveButton';
import type { TdrResourceExport } from '../Common/TdrResourceExport';
import { CrimesHediondosFilters } from './CrimesHediondosFilters';

const mocks = vi.hoisted(() => ({
  saves: vi.fn<(props: ComponentProps<typeof SaveButton>) => void>(),
  exports: vi.fn<(props: ComponentProps<typeof TdrResourceExport>) => void>(),
}));
vi.mock('@components/Common/SaveButton', () => ({
  SaveButton: (props: ComponentProps<typeof SaveButton>) => {
    mocks.saves(props);
    return null;
  },
}));
vi.mock('@components/Common/TdrResourceExport', () => ({
  TdrResourceExport: (props: ComponentProps<typeof TdrResourceExport>) => {
    mocks.exports(props);
    return null;
  },
}));
vi.mock('@components/Common', () => ({ FilterSegments: () => null, FilterSwitch: () => null }));
vi.mock('@components/Layout', () => ({
  SiderContent: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@hooks/useQueryParams', () => ({
  useQueryParams: () => ({
    queryParams: new URLSearchParams(),
    addParam: vi.fn(),
    addParams: vi.fn(),
    is: () => false,
  }),
}));

function query<T>(
  overrides: Partial<UseResourceFirestoreDataReturnType<T>> = {},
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
    ...overrides,
  };
}

beforeEach(() => vi.clearAllMocks());

it('keeps Locations and Victims saves and export guards independent of Weapons', () => {
  const weaponsQuery = query<CrimesHediondosCardData>();
  const locationsQuery = query<CrimesHediondosCardData>({ isDirty: true, hasFirestoreData: true });
  const victimsQuery = query<CrimesHediondosCardData>({ isSaving: true, isSuccess: false });
  renderToStaticMarkup(
    createElement(CrimesHediondosFilters, {
      weaponsQuery,
      locationsQuery,
      victimsQuery,
      evidenceQuery: query<CrimesHediondosCardData>(),
      scenesQuery: query<CrimeSceneTileData>(),
    }),
  );
  mocks.saves.mock.calls[2][0].onSave();
  mocks.saves.mock.calls[3][0].onSave();
  expect(locationsQuery.save).toHaveBeenCalledOnce();
  expect(victimsQuery.save).toHaveBeenCalledOnce();
  expect(weaponsQuery.save).not.toHaveBeenCalled();
  expect(mocks.exports.mock.calls[2][0]).toMatchObject({
    docId: 'crimeLocations',
    fileName: 'crime-locations.json',
    isDirty: true,
    isSaving: false,
    isReady: true,
    hasNewData: true,
  });
  expect(mocks.exports.mock.calls[3][0]).toMatchObject({
    docId: 'crimeVictims',
    fileName: 'crime-victims.json',
    isDirty: false,
    isSaving: true,
    isReady: false,
    hasNewData: false,
  });
});
