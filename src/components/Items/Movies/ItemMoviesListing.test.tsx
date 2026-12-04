// @vitest-environment jsdom

import { useTablePagination } from '@hooks/useTablePagination';
import { cleanup, render } from '@testing-library/react';
import type { DailyMovieSet } from '@types';
import type { ComponentProps, ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ItemMoviesListing } from './ItemMoviesListing';
import type { ItemsMoviesTable } from './ItemsMoviesTable';

const mocks = vi.hoisted(() => ({
  table: vi.fn<(rows: DailyMovieSet[], page: number | undefined) => void>(),
  warning: vi.fn(),
}));
const message = { warning: mocks.warning };
function Container({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
vi.mock('antd', () => ({
  App: { useApp: () => ({ message }) },
  Space: Container,
  Typography: { Title: Container },
}));
vi.mock('./ItemsMoviesTable', () => ({
  ItemsMoviesTable: ({ rows, isReady }: ComponentProps<typeof ItemsMoviesTable>) => {
    const pagination = useTablePagination({ total: rows.length, isReady });
    mocks.table(rows, pagination ? pagination.current : undefined);
    return null;
  },
}));

afterEach(cleanup);

it('preserves a loading movie-page deep link and refreshes the rows when the result arrives', () => {
  const props: ComponentProps<typeof ItemMoviesListing> = {
    data: {},
    isLoading: true,
    isSuccess: false,
    error: null,
    firestoreData: {},
    hasFirestoreData: false,
    isSaving: false,
    save: vi.fn(),
    addEntryToUpdate: vi.fn(),
    entriesToUpdate: {},
    isDirty: false,
  };
  const view = render(<ItemMoviesListing {...props} />, {
    wrapper: ({ children }) => <MemoryRouter initialEntries={['/?page=3']}>{children}</MemoryRouter>,
  });
  expect(mocks.table.mock.calls.at(-1)).toEqual([[], 3]);
  const data = Object.fromEntries(
    Array.from({ length: 40 }, (_, index) => {
      const movie = { id: String(index), title: `Movie ${index}`, year: 2000, itemsIds: [] };
      return [movie.id, movie];
    }),
  );
  view.rerender(
    <ItemMoviesListing
      {...props}
      data={data}
      isLoading={false}
      isSuccess
    />,
  );
  expect(mocks.table.mock.calls.at(-1)?.[0]).toHaveLength(40);
  expect(mocks.table.mock.calls.at(-1)?.[1]).toBe(3);
  expect(mocks.warning).not.toHaveBeenCalled();
});
