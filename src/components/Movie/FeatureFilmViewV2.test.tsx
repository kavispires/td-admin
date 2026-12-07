// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { FeatureFilmViewV2 } from './FeatureFilmViewV2';
import { makeGuidedMovieDatabase, makeMovieDatabase } from './movieMaker.test-utils';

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

it('keeps an empty feature selection and cast history until the final three-title choice', () => {
  const db = makeGuidedMovieDatabase();
  render(view(db));
  fireEvent.click(screen.getByRole('radio', { name: 'Choose step by step' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const region = screen.getByRole('region', { name: 'Guided production choices' });
  const choices = within(region);
  expect(choices.getAllByRole('button', { name: /^Choose Genre/ })).toHaveLength(3);
  fireEvent.click(choices.getByRole('button', { name: 'Choose Genre 0' }));
  expect(choices.getByText('Genre 0')).toBeTruthy();
  expect(choices.getAllByRole('button', { name: /^Choose Subgenre/ })).toHaveLength(3);
  fireEvent.click(choices.getByRole('button', { name: 'Choose Subgenre 1' }));
  expect(choices.getByText('Genre 0')).toBeTruthy();
  expect(choices.getByText('Subgenre 1')).toBeTruthy();
  const featureCheckboxes = choices.getAllByRole('checkbox');
  expect(featureCheckboxes).toHaveLength(3);
  expect(choices.getAllByRole('checkbox', { checked: false })).toHaveLength(3);
  fireEvent.click(choices.getByRole('button', { name: 'Continue to cast' }));
  expect(screen.queryByRole('textbox', { name: 'Generated prompt' })).toBeNull();
  const selectedActors: string[] = [];
  for (let index = 0; index < 5; index++) {
    const options = choices.getAllByRole('button', { name: /^Choose actor/ });
    expect(options).toHaveLength(2);
    const actorId = options[0].getAttribute('aria-label')?.slice('Choose actor '.length);
    if (!actorId) throw new Error('Expected actor choice label');
    const roleId = db.genresData.genres['genre-0'].rolesIds[index];
    selectedActors.push(`${db.genresData.roles[roleId].title.en}: ${db.suspects[actorId].name.en}`);
    fireEvent.click(options[0]);
    if (index === 0) expect(choices.getByText(selectedActors[0])).toBeTruthy();
  }
  expect(choices.getByText('Genre 0')).toBeTruthy();
  expect(choices.getByText('Subgenre 1')).toBeTruthy();
  expect(choices.getByText('No additional features')).toBeTruthy();
  for (const label of selectedActors) expect(choices.getByText(label)).toBeTruthy();
  expect(screen.queryByRole('textbox', { name: 'Generated prompt' })).toBeNull();
  const titleOptions = choices.getAllByRole('button', { name: /^Choose The/ });
  expect(titleOptions).toHaveLength(3);
  expect(new Set(titleOptions.map((option) => option.getAttribute('aria-label'))).size).toBe(3);
  const selectedTitle = titleOptions[1].getAttribute('aria-label')?.slice('Choose '.length);
  if (!selectedTitle) throw new Error('Expected title choice label');
  fireEvent.click(titleOptions[1]);
  expect(screen.queryByRole('button', { name: 'Cancel guided choices' })).toBeNull();
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  expect(prompt).toContain(selectedTitle);
  expect(prompt).toContain('Features: None');
  expect(screen.getByRole('heading', { name: 'Cast · 5 characters' })).toBeTruthy();
});

it('allows confirming all three independent feature checkboxes', () => {
  render(view(makeGuidedMovieDatabase()));
  fireEvent.click(screen.getByRole('radio', { name: 'Choose step by step' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const region = screen.getByRole('region', { name: 'Guided production choices' });
  const choices = within(region);
  fireEvent.click(choices.getByRole('button', { name: 'Choose Genre 0' }));
  fireEvent.click(choices.getByRole('button', { name: 'Choose Subgenre 1' }));
  for (const checkbox of choices.getAllByRole('checkbox')) fireEvent.click(checkbox);
  expect(choices.getAllByRole('checkbox', { checked: true })).toHaveLength(3);
  fireEvent.click(choices.getByRole('button', { name: 'Continue to cast' }));
  for (const name of ['Feature 0', 'Feature 1', 'Feature 2']) expect(region.textContent).toContain(name);
  expect(choices.getAllByRole('button', { name: /^Choose actor/ })).toHaveLength(2);
  expect(screen.queryByText('Could not generate production')).toBeNull();
});

it('cancels guided mode without changing a previous production and keeps complete mode available', () => {
  render(view(makeGuidedMovieDatabase()));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  fireEvent.click(screen.getByRole('radio', { name: 'Choose step by step' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create TV Show' }));
  const region = screen.getByRole('region', { name: 'Guided production choices' });
  const choices = within(region);
  fireEvent.click(choices.getByRole('button', { name: 'Choose Genre 0' }));
  fireEvent.click(choices.getByRole('button', { name: 'Choose Subgenre 1' }));
  for (const checkbox of choices.getAllByRole('checkbox')) fireEvent.click(checkbox);
  fireEvent.click(choices.getByRole('checkbox', { name: 'Feature 1' }));
  fireEvent.click(choices.getByRole('button', { name: 'Continue to cast' }));
  expect(region.textContent).toContain('Feature 0');
  expect(region.textContent).toContain('Feature 2');
  expect(region.textContent).not.toContain('Feature 1');
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  expect(screen.getByRole('combobox', { name: 'Casting decks' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel guided choices' }));
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  expect(screen.getByRole('combobox', { name: 'Casting decks' }).hasAttribute('disabled')).toBe(false);
  fireEvent.click(screen.getByRole('radio', { name: 'Complete' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create TV Show' }));
  expect(screen.getByRole('heading', { name: 'Cast · 10 characters' })).toBeTruthy();
});

it('preserves the prior prompt and last guided step when final generation fails', () => {
  const db = makeGuidedMovieDatabase();
  const { rerender } = render(view(db));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const prompt = screen.getByRole('textbox', { name: 'Generated prompt' }).textContent;
  rerender(view({ ...db, archetypes: {} }));
  fireEvent.click(screen.getByRole('radio', { name: 'Choose step by step' }));
  fireEvent.click(screen.getByRole('button', { name: 'Create Feature Film' }));
  const choices = within(screen.getByRole('region', { name: 'Guided production choices' }));
  fireEvent.click(choices.getAllByRole('button', { name: /^Choose Genre/ })[0]);
  fireEvent.click(choices.getAllByRole('button', { name: /^Choose Subgenre/ })[0]);
  fireEvent.click(choices.getByRole('button', { name: 'Continue to cast' }));
  for (let index = 0; index < 5; index++) {
    fireEvent.click(choices.getAllByRole('button', { name: /^Choose actor/ })[0]);
  }
  const titleOptions = choices.getAllByRole('button', { name: /^Choose The/ });
  expect(titleOptions).toHaveLength(3);
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  fireEvent.click(titleOptions[0]);
  expect(screen.getByText('Could not generate production')).toBeTruthy();
  expect(choices.getAllByRole('button', { name: /^Choose The/ })).toHaveLength(3);
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
  fireEvent.click(choices.getByRole('button', { name: 'Cancel guided choices' }));
  expect(screen.queryByText('Could not generate production')).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Generated prompt' }).textContent).toBe(prompt);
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
