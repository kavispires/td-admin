// @vitest-environment jsdom

import { makeMovieDatabase } from '@components/Movie/movieMaker.test-utils';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import MovieMaker from './MovieMaker';

const mocks = vi.hoisted(() => ({ resource: vi.fn(), film: vi.fn() }));
vi.mock('@hooks/useTDResource', () => ({
  useTDResource: mocks.resource,
  useTDResourceNonCollection: mocks.resource,
}));
vi.mock('@hooks/useResourceFirestoreData', () => ({
  useResourceFirestoreData: () => {
    throw new Error('Movie Maker must not read Firestore');
  },
}));
vi.mock('@components/Layout', () => ({ PageLayout: ({ children }: { children: ReactNode }) => children }));
vi.mock('@components/Movie/FeatureFilmViewV2', () => ({
  FeatureFilmViewV2: (props: unknown) => {
    mocks.film(props);
    return <div>Movie Maker content</div>;
  },
}));
const db = makeMovieDatabase();
const resources: Dictionary<unknown> = {
  'movies-en': db.movies,
  'movies-pt': db.movies,
  'movie-genres': db.genresData,
  suspects: db.suspects,
  'suspects-extended-info': {},
  'testimony-statements-pt': db.testimonies,
  'testimony-answers': { 't-1-pt': { 'us-1': '[4,-1]' } },
  'character-archetypes-en': db.archetypes,
  'character-archetypes-pt': Object.fromEntries(
    Object.entries(db.archetypes).map(([id, archetype]) => [id, { ...archetype, name: `Arquétipo ${id}` }]),
  ),
  items: db.items,
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.resource.mockImplementation((name: string, options?: { select: (data: unknown) => unknown }) => {
    if (!(name in resources)) throw new Error(`Unexpected resource: ${name}`);
    const data = options?.select ? options.select(resources[name]) : resources[name];
    return { data, isSuccess: true, isLoading: false, error: null };
  });
});
afterEach(cleanup);
function setup(language: Language = 'en') {
  return render(
    <MemoryRouter initialEntries={[`/?language=${language}`]}>
      <MovieMaker />
    </MemoryRouter>,
  );
}

it.each(['en', 'pt'] as const)(
  'loads localized archetypes for %s while keeping Portuguese testimony facts',
  (language) => {
    setup(language);
    expect(screen.getByText('Movie Maker content')).toBeTruthy();
    expect(mocks.resource.mock.calls.map(([name]) => name)).toEqual([
      `movies-${language}`,
      'movie-genres',
      'suspects',
      'suspects-extended-info',
      'testimony-statements-pt',
      'testimony-answers',
      `character-archetypes-${language}`,
      'items',
    ]);
    expect(mocks.film).toHaveBeenCalledWith(
      expect.objectContaining({
        language,
        database: expect.objectContaining({
          testimonyAnswers: { 't-1-pt': { 'us-1': [4, -1] } },
          archetypes: resources[`character-archetypes-${language}`],
          testimonies: db.testimonies,
        }),
      }),
    );
  },
);

it.each(['loading', 'error'])('blocks generation while an added resource is %s', (status) => {
  const ready = mocks.resource.getMockImplementation();
  mocks.resource.mockImplementation((name, options) =>
    name === 'character-archetypes-en'
      ? {
          data: {},
          isSuccess: false,
          isLoading: status === 'loading',
          error: status === 'error' ? new Error('Archetypes unavailable') : null,
        }
      : ready?.(name, options),
  );
  const { container } = setup();
  expect(screen.queryByText('Movie Maker content')).toBeNull();
  if (status === 'error') expect(screen.getByText('Archetypes unavailable')).toBeTruthy();
  else expect(container.querySelector('.ant-spin-spinning')).not.toBeNull();
});

it('keeps the existing view but disables generation while localized archetypes are placeholders', () => {
  const ready = mocks.resource.getMockImplementation();
  mocks.resource.mockImplementation((name, options) => ({
    ...ready?.(name, options),
    isPlaceholderData: name === 'character-archetypes-en',
  }));
  setup();
  expect(screen.getByText('Movie Maker content')).toBeTruthy();
  expect(mocks.film).toHaveBeenCalledWith(expect.objectContaining({ canGenerate: false }));
});

it('blocks generation when published answers cannot be decoded', () => {
  const ready = mocks.resource.getMockImplementation();
  mocks.resource.mockImplementation((name, options) =>
    name === 'testimony-answers'
      ? { data: {}, isSuccess: false, isLoading: false, error: new Error('Invalid published answer JSON') }
      : ready?.(name, options),
  );
  setup();
  expect(screen.getByText('Invalid published answer JSON')).toBeTruthy();
  expect(screen.queryByText('Movie Maker content')).toBeNull();
});
