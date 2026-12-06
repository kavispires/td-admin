// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { FeatureFilmViewV2 } from './FeatureFilmViewV2';
import { makeMovieDatabase } from './movieMaker.test-utils';

const mocks = vi.hoisted(() => ({ copy: vi.fn() }));
vi.mock('@hooks/useCopyToClipboardFunction', () => ({ useCopyToClipboardFunction: () => mocks.copy }));
vi.mock('@components/Suspects/SuspectImageCard', () => ({
  SuspectImageCard: ({ cardId }: { cardId: string }) => <span>Artwork {cardId}</span>,
}));
beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function view(database = makeMovieDatabase(), language: Language = 'en', onLanguageChange = vi.fn()) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <FeatureFilmViewV2
          database={database}
          language={language}
          onLanguageChange={onLanguageChange}
        />
      </App>
    </ConfigProvider>
  );
}

it('generates a cast and copies the exact stable prompt, then regenerates a show', () => {
  const db = makeMovieDatabase();
  const { rerender } = render(view(db));
  expect(screen.queryByRole('textbox', { name: 'Generated prompt' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const cast = within(screen.getByRole('region', { name: 'Cast' }));
  expect(cast.getAllByRole('heading', { name: 'Fact' })).toHaveLength(5);
  expect(cast.getAllByRole('heading', { name: 'Personality' })).toHaveLength(5);
  expect(cast.queryByText('Traits:')).toBeNull();
  const input = screen.getByRole('textbox', { name: 'Generated prompt' });
  expect(input.hasAttribute('readonly')).toBe(true);
  const prompt = input.getAttribute('value') ?? input.textContent;
  fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }));
  expect(mocks.copy).toHaveBeenCalledWith(prompt);
  rerender(view(db, 'pt'));
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  expect(cast.getAllByRole('heading', { name: 'Fact' })).toHaveLength(5);
  fireEvent.click(screen.getByRole('button', { name: 'Create TV Show' }));
  expect(cast.getAllByRole('heading', { name: 'Fato' })).toHaveLength(10);
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toContain('8 episódios');
});

it('shows capacity errors without replacing the last generated cast or prompt', () => {
  const db = makeMovieDatabase();
  const { rerender } = render(view(db));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  rerender(view({ ...db, archetypes: {} }));
  fireEvent.click(screen.getByRole('button', { name: 'Create TV Show' }));
  expect(screen.getByText('Not enough unique archetypes: need 30 for 10 characters.')).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  expect(screen.getByRole('heading', { name: 'Cast · 5 characters' })).toBeTruthy();
  rerender(view(db));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  expect(screen.queryByText('Could not generate production')).toBeNull();
});

it('changes the generation language through the explicit selector', () => {
  const onLanguageChange = vi.fn();
  render(view(makeMovieDatabase(), 'en', onLanguageChange));
  fireEvent.click(screen.getByRole('radio', { name: 'Português' }));
  expect(onLanguageChange).toHaveBeenCalledWith('pt');
});

it('preserves the previous prompt and disables generation while language resources load', () => {
  const db = makeMovieDatabase();
  const { rerender } = render(view(db));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  rerender(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <FeatureFilmViewV2
          canGenerate={false}
          database={db}
          language="pt"
          onLanguageChange={vi.fn()}
        />
      </App>
    </ConfigProvider>,
  );

  expect(screen.getByRole('button', { name: 'Create Feature Film' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getByRole('button', { name: 'Create TV Show' }).hasAttribute('disabled')).toBe(true);
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
});

it('uses the chosen episode count only for the next show', () => {
  render(view());
  fireEvent.click(screen.getByRole('radio', { name: '6' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create TV Show' }));
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  expect(prompt).toContain('6-episode TV show');
  expect(screen.getByText('TV show · 6 episodes')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: '10' }));
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  fireEvent.click(screen.getByRole('button', { name: 'Create TV Show' }));
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toContain(
    '10-episode TV show',
  );
});

it('renders a generated cast when published suspects have no persona', () => {
  const db = makeMovieDatabase();
  db.suspects = Object.fromEntries(
    Object.entries(db.suspects).map(([id, { persona: _persona, ...actor }]) => [id, actor]),
  );
  render(view(db, 'pt'));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  expect(screen.queryByText('Could not generate production')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Cast · 5 characters' })).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toContain('Fato:');
});

it('casts only selected decks, maps Animal to pet, and applies changes only on generation', async () => {
  const db = makeMovieDatabase();
  const decks = ['adult', 'teen', 'kid', 'other', 'pet'];
  const baseActors = Object.values(db.suspects);
  db.suspects = Object.fromEntries(
    decks.flatMap((deck, deckIndex) =>
      baseActors.map((actor, index) => {
        const id = `us-${deckIndex * 100 + index + 1}`;
        return [id, { ...actor, id, deck }];
      }),
    ),
  );
  const user = userEvent.setup();
  render(view(db));
  expect(screen.getByText('60 eligible suspects. Applies to the next production only.')).toBeTruthy();
  for (const label of ['Adult', 'Teen', 'Kid', 'Other', 'Animal']) {
    expect(screen.getByText(label, { selector: '.ant-select-selection-item-content' })).toBeTruthy();
  }
  async function toggleDeck(label: string) {
    await user.click(screen.getByRole('combobox', { name: 'Casting decks' }));
    await user.click(
      await screen.findByText(label, {
        selector: '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content',
      }),
    );
    await user.keyboard('{Escape}');
  }
  for (const label of ['Adult', 'Teen', 'Kid', 'Other']) await toggleDeck(label);
  expect(screen.getByText('12 eligible suspects. Applies to the next production only.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const cast = within(screen.getByRole('region', { name: 'Cast' }));
  expect(
    cast
      .getAllByText(/^Artwork /)
      .every((element) =>
        Object.values(db.suspects).some(
          (actor) => actor.deck === 'pet' && element.textContent === `Artwork ${actor.id}`,
        ),
      ),
  ).toBe(true);
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  await toggleDeck('Teen');
  expect(screen.getByText('24 eligible suspects. Applies to the next production only.')).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  await user.click(screen.getByRole('button', { name: 'Create TV Show' }));
  expect(cast.getAllByText(/^Artwork /)).toHaveLength(10);
  expect(
    cast
      .getAllByText(/^Artwork /)
      .every((element) =>
        Object.values(db.suspects).some(
          (actor) => ['teen', 'pet'].includes(actor.deck) && element.textContent === `Artwork ${actor.id}`,
        ),
      ),
  ).toBe(true);
  const showPrompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  await toggleDeck('Teen');
  await toggleDeck('Animal');
  expect(screen.getByText('0 eligible suspects. Applies to the next production only.')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  expect(screen.getByText('Not enough unique actors: need 5.')).toBeTruthy();
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(showPrompt);
}, 15000);
