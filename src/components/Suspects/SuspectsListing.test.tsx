// @vitest-environment jsdom

import { useQueryParams } from '@hooks/useQueryParams';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { App, ConfigProvider } from 'antd';
import type { ComponentProps } from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { SuspectsListing } from './SuspectsListing';

const mocks = vi.hoisted(() => ({
  copy: vi.fn(),
  infer: vi.fn(),
}));

vi.mock('@hooks/useCardWidth', () => ({
  useCardWidth: () => [160, undefined],
}));
vi.mock('@components/Common', () => import('@components/Common/TransparentButton'));
vi.mock('@hooks/useCopyToClipboardFunction', () => ({
  useCopyToClipboardFunction: () => mocks.copy,
}));
vi.mock('./useInferFieldsFromTestimonies', () => ({
  useInferFieldsFromTestimonies: () => mocks.infer,
}));
vi.mock('./SuspectImageCard', () => ({
  SuspectImageCard: ({ cardId }: { cardId: string }) => <span>Artwork {cardId}</span>,
}));
vi.mock('./SuspectDrawer', () => ({
  SuspectDrawer: () => {
    const { queryParams } = useQueryParams();
    return <output aria-label="Editing suspect">{queryParams.get('suspectId')}</output>;
  },
}));
vi.mock('./SuspectCard', () => ({
  SuspectLabelTransformEditorModal: () => {
    const { queryParams } = useQueryParams();
    return <output aria-label="Editing label">{queryParams.get('editLabelId')}</output>;
  },
}));

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(cleanup);

function resource<T>(data: Dictionary<T>): UseResourceFirestoreDataReturnType<T> {
  return {
    data,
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
  };
}

function FilterUrlHistory() {
  const { queryParams } = useQueryParams();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="Listing URL">{queryParams.toString()}</output>
      <button
        onClick={() => navigate(-1)}
        type="button"
      >
        Previous URL
      </button>
      <button
        onClick={() => navigate(1)}
        type="button"
      >
        Next URL
      </button>
    </>
  );
}

function setup(search = '', description = 'A careful investigator', showHistory = false) {
  const first: SuspectCardData = {
    id: 'us-001',
    name: { en: 'Alice', pt: 'Alice' },
    persona: { en: 'The detective', pt: 'A detetive' },
    deck: 'adult',
    gender: 'female',
    race: 'black',
    age: '30-40',
    build: 'average',
    height: 'tall',
    features: ['longHair', 'blackHair'],
    labelTransform: '85|-2',
    gbExclusive: true,
  };
  const second: SuspectCardData = {
    ...first,
    id: 'us-002',
    name: { en: 'Bob', pt: 'Beto' },
  };
  const extended: SuspectExtendedInfoData = {
    id: first.id,
    prompt: 'A detective in a coat',
    description,
    animal: 'fox',
    occupation: 'detective',
    mbti: 'INTJ',
    zodiacSign: 'aries',
    alignment: 'lawful-good',
    ethnicity: '',
    tags: ['clever'],
  };
  const props: ComponentProps<typeof SuspectsListing> = {
    suspectsQuery: resource({ [first.id]: first, [second.id]: second }),
    suspectsExtendedInfoQuery: resource({ [first.id]: extended }),
  };
  const rendered = render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <MemoryRouter initialEntries={[`/${search}`]}>
          <SuspectsListing {...props} />
          {showHistory && <FilterUrlHistory />}
        </MemoryRouter>
      </App>
    </ConfigProvider>,
  );
  return { ...props, first, second, extended, unmount: rendered.unmount, user: userEvent.setup() };
}

async function selectFilterOption(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  option: string,
  search = false,
) {
  const input = screen.getByLabelText(label);
  await user.click(input);
  if (search) await user.type(input, option);
  await user.click(
    await screen.findByText(option, {
      selector: '.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option-content',
    }),
  );
}

it.each(['', '?activeFeature=glasses&activeTag=clever'])(
  'starts every listing panel collapsed, including with active highlights (%s)',
  async (search) => {
    const { user } = setup(search);
    for (const name of ['Filters', 'Display fields', 'Quick edit', 'Copy message and inference tools']) {
      const panel = screen.getByRole('button', { name });
      expect(panel.getAttribute('aria-expanded')).toBe('false');
      await user.click(panel);
      expect(panel.getAttribute('aria-expanded')).toBe('true');
    }
  },
);

it('restores URL filters after remounts and browser navigation and clears only filter parameters', async () => {
  const filters = {
    match: 'any',
    rules: [
      { id: 'saved', field: 'name.en', operator: 'equals', value: 'Alice' },
      { id: 'draft', operator: 'missing', value: '' },
    ],
  };
  const params = new URLSearchParams({ variant: 'zt', sortBy: 'name.en', filters: JSON.stringify(filters) });
  const { unmount, suspectsQuery, suspectsExtendedInfoQuery } = setup(`?${params}`, undefined, true);
  expect(screen.getByText('Showing 1 of 2 suspects')).toBeTruthy();
  expect(screen.queryByText('Artwork us-002')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Filters (1)' }));
  expect(
    screen.getByRole('combobox', { name: 'Filter matching' }).closest('.ant-select')?.textContent,
  ).toContain('Match any');
  expect(screen.getAllByRole('button', { name: /^Remove filter/ })).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Filter value 1'), { target: { value: 'Bob & João' } });
  expect(screen.getByText('Showing 0 of 2 suspects')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Previous URL' }));
  await waitFor(() => expect(screen.getByText('Artwork us-001')).toBeTruthy());
  fireEvent.click(screen.getByRole('button', { name: 'Next URL' }));
  await waitFor(() => expect(screen.getByText('Showing 0 of 2 suspects')).toBeTruthy());
  const savedQuery = screen.getByLabelText('Listing URL').textContent;
  expect(savedQuery).toBeTruthy();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  unmount();
  setup(`?${savedQuery}`, undefined, true);
  expect(screen.getByText('Showing 0 of 2 suspects')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Filters (1)' }));
  expect(screen.getByLabelText('Filter value 1').getAttribute('value')).toBe('Bob & João');
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('2 total suspects')).toBeTruthy();
  expect(screen.getByLabelText('Listing URL').textContent).toBe('variant=zt&sortBy=name.en');
});

it('warns and removes malformed URL filters without removing other settings', () => {
  setup('?variant=zt&filters=not-json', undefined, true);
  expect(screen.getByText('2 total suspects')).toBeTruthy();
  expect(screen.getByText(/Invalid suspect filters in the URL were reset/)).toBeTruthy();
  expect(screen.getByLabelText('Listing URL').textContent).toBe('variant=zt');
});

it('filters hidden fields in cards and the table without losing the open drawer or editing data', async () => {
  const { user, suspectsQuery, suspectsExtendedInfoQuery } = setup();
  await user.click(screen.getByLabelText('Edit us-001'));
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  await user.click(screen.getByRole('button', { name: 'Clear all' }));
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.click(screen.getByRole('button', { name: /Add filter/ }));
  await selectFilterOption(user, 'Filter field 1', 'Description', true);
  expect(screen.getByText('Showing 1 of 2 suspects')).toBeTruthy();
  expect(screen.queryByText('Artwork us-001')).toBeNull();
  expect(screen.getByText('Artwork us-002')).toBeTruthy();
  expect(screen.getByLabelText('Editing suspect').textContent).toBe('us-001');
  await user.click(screen.getByText('Table', { selector: 'span' }));
  const table = within(screen.getByRole('table'));
  expect(table.queryByText('us-001')).toBeNull();
  expect(table.getByText('us-002')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(screen.getByText('2 total suspects')).toBeTruthy();
  expect(table.getByText('us-001')).toBeTruthy();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsQuery.save).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
}, 15000);

it('shows animal values independently of the indicator in cards and a sortable table column', async () => {
  localStorage.setItem(
    'TD_ADMIN_SUSPECTS_DISPLAY_FIELDS',
    JSON.stringify({ version: 2, fields: ['animal'] }),
  );
  const { user, unmount, suspectsQuery, suspectsExtendedInfoQuery } = setup();
  expect(screen.getByLabelText('Animal indicator for us-001')).toBeTruthy();
  expect(screen.queryByText('Animal: fox')).toBeNull();

  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  await user.click(screen.getByRole('checkbox', { name: 'Animal' }));
  expect(screen.getByText('Animal: fox')).toBeTruthy();
  await user.click(screen.getByRole('checkbox', { name: 'Animal indicator' }));
  expect(screen.queryByLabelText('Animal indicator for us-001')).toBeNull();
  expect(screen.getByText('Animal: fox')).toBeTruthy();

  await user.click(screen.getByText('Table', { selector: 'span' }));
  const table = within(screen.getByRole('table'));
  expect(table.getByRole('columnheader', { name: /Animal/ })).toBeTruthy();
  expect(table.getByText('fox')).toBeTruthy();
  expect(table.getByText('-')).toBeTruthy();
  await user.click(table.getByRole('columnheader', { name: /Animal/ }));
  expect(table.getAllByRole('row')[1].textContent).toContain('us-002');
  await user.click(screen.getByRole('checkbox', { name: 'Animal' }));
  expect(table.queryByRole('columnheader', { name: /Animal/ })).toBeNull();
  await user.click(screen.getByRole('checkbox', { name: 'Animal' }));
  expect(table.getByText('fox')).toBeTruthy();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();

  unmount();
  setup();
  expect(screen.getByText('Animal: fox')).toBeTruthy();
  expect(screen.queryByLabelText('Animal indicator for us-001')).toBeNull();
}, 15000);

it('combines all/any rules, shows empty results in both views, and removes individual rules', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.click(screen.getByRole('button', { name: /Add filter/ }));
  await selectFilterOption(user, 'Filter field 1', 'Description', true);
  await user.click(screen.getByRole('button', { name: /Add filter/ }));
  await selectFilterOption(user, 'Filter field 2', 'Prompt', true);
  await selectFilterOption(user, 'Filter condition 2', 'Has a value');
  expect(screen.getByText('Showing 0 of 2 suspects')).toBeTruthy();
  expect(screen.getByText('No suspects match these filters.')).toBeTruthy();
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(within(screen.getByRole('table')).getByText('No suspects match these filters.')).toBeTruthy();
  await selectFilterOption(user, 'Filter matching', 'Match any (OR)');
  expect(screen.getByText('Showing 2 of 2 suspects')).toBeTruthy();
  await user.click(screen.getByLabelText('Remove filter 1'));
  expect(screen.getByText('Showing 1 of 2 suspects')).toBeTruthy();
  expect(within(screen.getByRole('table')).getByText('us-001')).toBeTruthy();
  expect(within(screen.getByRole('table')).queryByText('us-002')).toBeNull();
}, 15000);

it('matches text values and offers tag choices from all suspects rather than just the results', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.click(screen.getByRole('button', { name: /Add filter/ }));
  await selectFilterOption(user, 'Filter field 1', 'Name (EN)', true);
  await selectFilterOption(user, 'Filter condition 1', 'Includes');
  expect(screen.getByText('2 total suspects')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Filter value 1'), { target: { value: 'BOB' } });
  expect(screen.getByText('Showing 1 of 2 suspects')).toBeTruthy();
  expect(screen.queryByText('Artwork us-001')).toBeNull();
  await selectFilterOption(user, 'Filter field 1', 'Tags', true);
  expect(screen.getByText('Artwork us-002')).toBeTruthy();
  expect(screen.queryByText('Artwork us-001')).toBeNull();
  await selectFilterOption(user, 'Filter condition 1', 'Includes');
  await selectFilterOption(user, 'Filter value 1', 'clever');
  expect(screen.getByText('Artwork us-001')).toBeTruthy();
  expect(screen.queryByText('Artwork us-002')).toBeNull();
}, 15000);

it('keeps feature and tag quick editing together, ignoring legacy extended highlights without changing data', async () => {
  const { first, extended, suspectsQuery, suspectsExtendedInfoQuery, user } = setup(
    '?activeFeature=glasses&activeTag=clever&activeExtendedInfo=animal.fox',
  );
  const originalCore = structuredClone(suspectsQuery.data);
  const originalExtended = structuredClone(suspectsExtendedInfoQuery.data);

  await user.click(screen.getByRole('button', { name: 'Quick edit' }));
  expect(screen.getByRole('combobox', { name: 'Feature Highlight' })).toBeTruthy();
  expect(screen.getByRole('combobox', { name: 'Tag Highlight' })).toBeTruthy();
  expect(screen.queryByText(/Extended Info Highlight/)).toBeNull();
  expect(screen.queryByText('animal.fox:')).toBeNull();
  expect(screen.getByText('2 total suspects')).toBeTruthy();

  await user.click(screen.getByRole('switch', { name: 'glasses for us-001' }));
  expect(suspectsQuery.addEntryToUpdate).toHaveBeenCalledExactlyOnceWith(first.id, {
    ...first,
    features: [...first.features, 'glasses'],
  });
  await user.click(screen.getByRole('switch', { name: 'Tag clever for us-001' }));
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).toHaveBeenCalledExactlyOnceWith(first.id, {
    ...extended,
    tags: [],
  });
  expect(suspectsQuery.data).toEqual(originalCore);
  expect(suspectsExtendedInfoQuery.data).toEqual(originalExtended);
  expect(suspectsQuery.save).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
});

it('creates extended info with the correct ID when quick-editing a tag on a suspect without it', async () => {
  const { suspectsExtendedInfoQuery, suspectsQuery, user } = setup('?activeTag=clever');
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  await user.click(screen.getByRole('switch', { name: 'Tag clever for us-002' }));
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).toHaveBeenCalledExactlyOnceWith(
    'us-002',
    expect.objectContaining({ id: 'us-002', tags: ['clever'] }),
  );
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
});

it('indicates missing descriptions and respects the missing-data warnings display setting', async () => {
  const { user, suspectsQuery, suspectsExtendedInfoQuery } = setup();
  expect(screen.queryByRole('img', { name: 'Missing description for us-001' })).toBeNull();
  const indicator = screen.getByRole('img', { name: 'Missing description for us-002' });
  await user.hover(indicator);
  expect(await screen.findByRole('tooltip', { name: 'Missing description' })).toBeTruthy();
  await user.unhover(indicator);
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  await user.click(screen.getByRole('checkbox', { name: 'Missing-data warnings' }));
  expect(screen.queryByRole('img', { name: /Missing description for/ })).toBeNull();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsQuery.save).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
}, 10000);

it.each(['', ' \t '])('indicates a blank description (%j)', (description) => {
  setup('', description);
  expect(screen.getByRole('img', { name: 'Missing description for us-001' })).toBeTruthy();
});

it('retains the tag draft across collapsing quick edit and only applies it explicitly', async () => {
  const { suspectsQuery, suspectsExtendedInfoQuery, user } = setup();
  await user.click(screen.getByRole('button', { name: 'Quick edit' }));
  const tag = screen.getByRole('combobox', { name: 'Tag Highlight' });
  const quickEditPanel = screen.getByRole('button', { name: 'Quick edit' }).closest('.ant-collapse');
  expect(quickEditPanel?.classList.contains('suspects-listing__quick-edit--sticky')).toBe(false);
  await user.type(tag, 'observant{enter}');
  const quickEdit = screen.getByRole('button', { name: 'Quick edit' });
  expect(quickEdit.getAttribute('aria-expanded')).toBe('true');
  await user.click(quickEdit);
  expect(quickEdit.getAttribute('aria-expanded')).toBe('false');
  await user.click(quickEdit);
  expect(quickEdit.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('combobox', { name: 'Tag Highlight' })).toBe(tag);
  expect(screen.queryByRole('switch', { name: 'Tag observant for us-001' })).toBeNull();
  expect(quickEditPanel?.classList.contains('suspects-listing__quick-edit--sticky')).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.getByRole('switch', { name: 'Tag observant for us-001' })).toBeTruthy();
  expect(quickEditPanel?.classList.contains('suspects-listing__quick-edit--sticky')).toBe(true);
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  await user.click(screen.getByText('Clear', { selector: 'button span' }));
  expect(screen.getByRole('switch', { name: 'Tag observant for us-001' })).toBeTruthy();
  expect(quickEditPanel?.classList.contains('suspects-listing__quick-edit--sticky')).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.queryByRole('switch', { name: 'Tag observant for us-001' })).toBeNull();
  expect(quickEditPanel?.classList.contains('suspects-listing__quick-edit--sticky')).toBe(false);
}, 10000);

it('preserves the shared message while tools are collapsed and only infers on explicit action', async () => {
  const { suspectsQuery, suspectsExtendedInfoQuery, extended, user } = setup();
  await user.click(screen.getByRole('button', { name: /Copy message and inference tools/ }));
  const input = screen.getByRole('textbox', { name: 'Shared copy message' });
  fireEvent.change(input, { target: { value: 'Custom image prefix' } });
  const tools = screen.getByRole('button', { name: /Copy message and inference tools/ });
  await user.click(tools);
  await user.click(tools);
  expect(screen.getByRole('textbox', { name: 'Shared copy message' })).toBe(input);
  expect(localStorage.getItem('TD_ADMIN_SUSPECTS_COPY_MESSAGE')).toBe('Custom image prefix');
  expect(mocks.infer).not.toHaveBeenCalled();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsQuery.save).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Filters' }));
  await user.click(screen.getByRole('button', { name: /Add filter/ }));
  await selectFilterOption(user, 'Filter field 1', 'Description', true);
  expect(screen.getByText('Showing 1 of 2 suspects')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: /Infer info from Testimonies/ }));
  await waitFor(() => expect(mocks.infer).toHaveBeenCalledWith(extended));
  await waitFor(() => expect(mocks.infer).toHaveBeenCalledTimes(2));
  expect(mocks.infer).toHaveBeenNthCalledWith(2, expect.objectContaining({ id: 'us-002', tags: [] }));
  await waitFor(
    () =>
      expect(
        screen
          .getByRole('button', { name: /Infer info from Testimonies/ })
          .classList.contains('ant-btn-loading'),
      ).toBe(false),
    { timeout: 3000 },
  );
}, 10000);

it('keeps card/table editing, label placement, and a single message-copy action per suspect', async () => {
  const { user, extended } = setup('?activeFeature=glasses');
  expect(
    screen.getByRole('button', { name: 'Quick edit' }).closest('.suspects-listing__quick-edit--sticky'),
  ).toBeTruthy();
  await user.click(screen.getByRole('button', { name: /Copy message and inference tools/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Shared copy message' }), {
    target: { value: 'Draw <prompt>' },
  });
  const cardEdit = screen.getByLabelText('Edit us-001');
  expect(screen.getAllByLabelText(/^Copy message for/)).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
  await user.click(screen.getByLabelText('Copy message for us-001'));
  expect(mocks.copy).toHaveBeenCalledWith(`Draw ${extended.prompt}`);
  await user.click(cardEdit);
  expect(screen.getByLabelText('Editing suspect').textContent).toBe('us-001');
  await user.click(screen.getByLabelText('Edit label placement for us-002'));
  expect(screen.getByLabelText('Editing label').textContent).toBe('us-002');
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(screen.getByRole('table')).toBeTruthy();
  expect(screen.getByText('Beto')).toBeTruthy();
  expect(screen.getAllByLabelText(/^Copy message for/)).toHaveLength(2);
  await user.click(screen.getByLabelText('Edit us-002'));
  expect(screen.getByLabelText('Editing suspect').textContent).toBe('us-002');
  expect(screen.getAllByRole('switch')).toHaveLength(2);
  await user.click(screen.getByText('Cards', { selector: 'span' }));
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.getByLabelText('Edit label placement for us-002')).toBeTruthy();
});

it('clears optional details and shows only selected fields without hiding identity or quick-edit actions', async () => {
  const { user, suspectsQuery, suspectsExtendedInfoQuery } = setup('?activeFeature=glasses&activeTag=clever');
  expect(screen.getByText('Beto')).toBeTruthy();
  expect(screen.getByText('Bob')).toBeTruthy();
  expect(screen.getAllByText('A detetive')).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  await user.click(screen.getByRole('button', { name: 'Clear all' }));

  expect(screen.queryByText('Beto')).toBeNull();
  expect(screen.queryByText('Bob')).toBeNull();
  expect(screen.queryByText('A detetive')).toBeNull();
  expect(screen.queryByText('30-40')).toBeNull();
  expect(screen.queryByText('2 feats')).toBeNull();
  expect(screen.getByText('us-002')).toBeTruthy();
  expect(screen.getByText('Artwork us-002')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit us-002' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Copy message for us-002' })).toBeNull();
  expect(screen.getByRole('switch', { name: 'glasses for us-001' })).toBeTruthy();
  expect(screen.getByRole('switch', { name: 'Tag clever for us-001' })).toBeTruthy();

  await user.click(screen.getByRole('checkbox', { name: 'Name (EN)' }));
  expect(screen.getByText('Bob')).toBeTruthy();
  expect(screen.queryByText('Beto')).toBeNull();
  await user.click(screen.getByText('Table', { selector: 'span' }));
  const table = within(screen.getByRole('table'));
  expect(table.getByRole('columnheader', { name: /Name \(EN\)/ })).toBeTruthy();
  expect(table.queryByRole('columnheader', { name: /Gender|Age|Race|Build|Height|Features/ })).toBeNull();
  expect(table.getByText('Artwork us-002')).toBeTruthy();
  expect(table.getByText('us-002')).toBeTruthy();
  expect(table.getByText('Bob')).toBeTruthy();
  expect(table.queryByText('Beto')).toBeNull();
  expect(table.getByRole('switch', { name: 'glasses for us-001' })).toBeTruthy();
  expect(table.getByRole('columnheader', { name: 'Quick edit' })).toBeTruthy();
  expect(table.queryByRole('button', { name: 'Edit us-002' })).toBeNull();
  expect(table.queryByRole('button', { name: 'Copy message for us-002' })).toBeNull();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsQuery.save).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
}, 10000);

it('remembers an empty display selection across visits and can restore the original defaults', async () => {
  const firstVisit = setup();
  await firstVisit.user.click(screen.getByRole('button', { name: 'Display fields' }));
  await firstVisit.user.click(screen.getByRole('button', { name: 'Clear all' }));
  firstVisit.unmount();

  const { user } = setup();
  expect(screen.getByText('Artwork us-002')).toBeTruthy();
  expect(screen.getByText('us-002')).toBeTruthy();
  expect(screen.queryByText('Bob')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Edit us-002' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Copy message for us-002' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  expect(screen.getByRole('button', { name: 'Clear all' }).hasAttribute('disabled')).toBe(true);
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  expect(screen.getByRole('columnheader', { name: /ID/ })).toBeTruthy();
  await user.click(screen.getByText('Cards', { selector: 'span' }));
  await user.click(screen.getByRole('button', { name: 'Reset to defaults' }));
  expect(screen.getByText('Bob')).toBeTruthy();
  expect(screen.getByText('Beto')).toBeTruthy();
  expect(screen.getAllByText('A detetive')).toHaveLength(2);
  expect(screen.getAllByText('30-40')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Edit us-002' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Copy message for us-002' })).toBeTruthy();
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(screen.getByRole('columnheader', { name: /Name \(PT\)/ })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: /Gender/ })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: /Features/ })).toBeTruthy();
}, 10000);

it('toggles copy and edit independently while always showing labels in cards and the table', async () => {
  const { user } = setup();
  expect(screen.getByLabelText('Copy message for us-001').textContent).toBe('Copy');
  expect(screen.getByLabelText('Edit us-001').textContent).toBe('Edit');
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  expect(screen.queryByLabelText('Button labels')).toBeNull();
  const copyCheckbox = screen.getByRole('checkbox', { name: 'Copy button' });
  const editCheckbox = screen.getByRole('checkbox', { name: 'Edit button' });
  await user.click(copyCheckbox);
  expect(screen.queryByLabelText('Copy message for us-001')).toBeNull();
  expect(screen.getByLabelText('Edit us-001')).toBeTruthy();
  await user.click(copyCheckbox);
  await user.click(editCheckbox);
  expect(screen.getByLabelText('Copy message for us-001')).toBeTruthy();
  expect(screen.queryByLabelText('Edit us-001')).toBeNull();
  await user.click(editCheckbox);
  expect(screen.getByLabelText('Copy message for us-001').textContent).toBe('Copy');
  expect(screen.getByLabelText('Edit us-001').textContent).toBe('Edit');
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(screen.getByLabelText('Copy message for us-001').textContent).toBe('Copy');
  expect(screen.getByLabelText('Edit us-001').textContent).toBe('Edit');
  await user.click(copyCheckbox);
  expect(screen.queryByLabelText('Copy message for us-001')).toBeNull();
  expect(screen.getByLabelText('Edit us-001')).toBeTruthy();
  await user.click(editCheckbox);
  expect(screen.queryByRole('columnheader', { name: 'Actions' })).toBeNull();
  expect(screen.queryByLabelText('Edit us-001')).toBeNull();
}, 10000);

it('keeps legacy display choices and the previously always-visible copy and edit actions', async () => {
  localStorage.setItem('TD_ADMIN_SUSPECTS_DISPLAY_FIELDS', JSON.stringify(['nameEN']));
  setup();
  expect(screen.getByText('Bob')).toBeTruthy();
  expect(screen.queryByText('Beto')).toBeNull();
  expect(screen.queryByText('30-40')).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy message for us-002' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Edit us-002' })).toBeTruthy();
});

it('copies hidden fields from the latest template, warns about missing data, and rejects unknown placeholders', async () => {
  const { user, unmount } = setup('?prompt=ghibli');
  await user.click(screen.getByRole('button', { name: /Copy message and inference tools/ }));
  const input = screen.getByRole('textbox', { name: 'Shared copy message' });
  fireEvent.change(input, {
    target: { value: '<name.en>: <features>, animal: <animal>' },
  });
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  await user.click(screen.getByRole('button', { name: 'Clear all' }));
  await user.click(screen.getByRole('checkbox', { name: 'Copy button' }));
  expect(screen.queryByText('Bob')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Copy message for us-001' }));
  expect(mocks.copy).toHaveBeenLastCalledWith('Alice: longHair, blackHair, animal: fox');
  await user.click(screen.getByRole('button', { name: 'Copy message for us-002' }));
  expect(mocks.copy).toHaveBeenLastCalledWith('Bob: longHair, blackHair, animal: ');
  expect(await screen.findByText('us-002: missing values left blank: animal')).toBeTruthy();
  fireEvent.change(input, { target: { value: 'Describe <unknown>' } });
  await user.click(screen.getByRole('button', { name: 'Copy message for us-001' }));
  expect(mocks.copy).toHaveBeenCalledTimes(2);
  expect(await screen.findByText('Unknown placeholders: unknown')).toBeTruthy();

  fireEvent.change(input, { target: { value: 'Describe <name.en>' } });
  unmount();
  setup();
  await user.click(screen.getByRole('button', { name: 'Copy message for us-002' }));
  expect(mocks.copy).toHaveBeenLastCalledWith('Describe Bob');
}, 15000);

it('copies only filtered suspects with selected display fields followed by copy-only fields', async () => {
  localStorage.setItem(
    'TD_ADMIN_SUSPECTS_DISPLAY_FIELDS',
    JSON.stringify({ version: 2, fields: ['nameEN', 'tags', 'animal'] }),
  );
  const filters = {
    match: 'all',
    rules: [{ id: 'name', field: 'name.en', operator: 'equals', value: 'Alice' }],
  };
  const { user } = setup(`?${new URLSearchParams({ filters: JSON.stringify(filters) })}`, 'Tall\tand\nsharp');
  await user.click(screen.getByRole('button', { name: 'Display fields' }));
  for (const name of ['Deck', 'Tags', 'Description']) {
    await user.click(screen.getByRole('checkbox', { name }));
  }
  await user.click(screen.getByRole('button', { name: /Copy data/ }));
  expect(mocks.copy).toHaveBeenLastCalledWith(
    [
      'ID\tName (EN)\tTag count\tDeck\tTags\tDescription',
      'us-001\tAlice\t1\tadult\tclever\tTall and sharp',
    ].join('\n'),
  );
  expect(screen.queryByText('adult')).toBeNull();
  expect(JSON.parse(localStorage.getItem('TD_ADMIN_SUSPECTS_COPY_FIELDS') ?? '[]')).toEqual([
    'deck',
    'tagList',
    'description',
  ]);
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(screen.queryByRole('columnheader', { name: /Deck|Tags|Description/ })).toBeNull();
}, 10000);
