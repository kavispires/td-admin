// @vitest-environment jsdom

import { useQueryParams } from '@hooks/useQueryParams';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { App, ConfigProvider } from 'antd';
import type { ComponentProps } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { PROMPT_KEY } from './PromptBuilder';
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

function setup(search = '') {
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
    description: 'A careful investigator',
    animal: 'fox',
    occupation: 'detective',
    mbti: 'INTJ',
    zodiacSign: 'aries',
    alignment: 'lawful-good',
    sexualOrientation: 'straight',
    ethnicity: '',
    economicClass: 'middle',
    educationLevel: 'college',
    tags: ['clever'],
  };
  const props: ComponentProps<typeof SuspectsListing> = {
    suspectsQuery: resource({ [first.id]: first, [second.id]: second }),
    suspectsExtendedInfoQuery: resource({ [first.id]: extended }),
  };
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <MemoryRouter initialEntries={[`/${search}`]}>
          <SuspectsListing {...props} />
        </MemoryRouter>
      </App>
    </ConfigProvider>,
  );
  return { ...props, first, second, extended, user: userEvent.setup() };
}

it('keeps feature and tag quick editing together, ignoring legacy extended highlights without changing data', async () => {
  const { first, extended, suspectsQuery, suspectsExtendedInfoQuery, user } = setup(
    '?activeFeature=glasses&activeTag=clever&activeExtendedInfo=economicClass.upper',
  );
  const originalCore = structuredClone(suspectsQuery.data);
  const originalExtended = structuredClone(suspectsExtendedInfoQuery.data);

  expect(screen.getByRole('combobox', { name: 'Feature Highlight' })).toBeTruthy();
  expect(screen.getByRole('combobox', { name: 'Tag Highlight' })).toBeTruthy();
  expect(screen.queryByText(/Extended Info Highlight/)).toBeNull();
  expect(screen.queryByText('economicClass.upper:')).toBeNull();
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

it('retains the tag draft across collapsing quick edit and only applies it explicitly', async () => {
  const { suspectsQuery, suspectsExtendedInfoQuery, user } = setup();
  const tag = screen.getByRole('combobox', { name: 'Tag Highlight' });
  await user.type(tag, 'observant{enter}');
  const quickEdit = screen.getByRole('button', { name: 'Quick edit' });
  expect(quickEdit.getAttribute('aria-expanded')).toBe('true');
  await user.click(quickEdit);
  expect(quickEdit.getAttribute('aria-expanded')).toBe('false');
  await user.click(quickEdit);
  expect(quickEdit.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getByRole('combobox', { name: 'Tag Highlight' })).toBe(tag);
  expect(screen.queryByRole('switch', { name: 'Tag observant for us-001' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.getByRole('switch', { name: 'Tag observant for us-001' })).toBeTruthy();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  await user.click(screen.getByText('Clear', { selector: 'button span' }));
  expect(screen.getByRole('switch', { name: 'Tag observant for us-001' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Apply' }));
  expect(screen.queryByRole('switch', { name: 'Tag observant for us-001' })).toBeNull();
});

it('preserves prompt state while tools are collapsed and only infers on explicit action', async () => {
  const { suspectsQuery, suspectsExtendedInfoQuery, extended, user } = setup();
  const input = screen.getByRole('textbox', { name: 'Custom Prompt' });
  fireEvent.change(input, { target: { value: 'Custom image prefix' } });
  const tools = screen.getByRole('button', { name: /Prompt and inference tools/ });
  await user.click(tools);
  await user.click(tools);
  expect(screen.getByRole('textbox', { name: 'Custom Prompt' })).toBe(input);
  expect(localStorage.getItem(PROMPT_KEY)).toBe('Custom image prefix');
  expect(mocks.infer).not.toHaveBeenCalled();
  expect(suspectsQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.addEntryToUpdate).not.toHaveBeenCalled();
  expect(suspectsQuery.save).not.toHaveBeenCalled();
  expect(suspectsExtendedInfoQuery.save).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: /Infer info from Testimonies/ }));
  await waitFor(() => expect(mocks.infer).toHaveBeenCalledWith(extended));
  await waitFor(() => expect(mocks.infer).toHaveBeenCalledTimes(2));
  await waitFor(
    () =>
      expect(
        screen
          .getByRole('button', { name: /Infer info from Testimonies/ })
          .classList.contains('ant-btn-loading'),
      ).toBe(false),
    { timeout: 3000 },
  );
});

it('keeps card/table editing, label placement, prompt copying, and incomplete suspects reachable', async () => {
  const { user, extended } = setup('?activeFeature=glasses');
  fireEvent.change(screen.getByRole('textbox', { name: 'Custom Prompt' }), {
    target: { value: 'Draw' },
  });
  const cardEdit = screen.getByRole('button', { name: 'Edit us-001' });
  await user.click(screen.getByRole('button', { name: 'Copy image prompt for us-001' }));
  expect(mocks.copy).toHaveBeenCalledWith(`Draw ${extended.prompt}`);
  await user.click(cardEdit);
  expect(screen.getByLabelText('Editing suspect').textContent).toBe('us-001');
  await user.click(screen.getByRole('button', { name: 'Edit label placement for us-002' }));
  expect(screen.getByLabelText('Editing label').textContent).toBe('us-002');
  await user.click(screen.getByText('Table', { selector: 'span' }));
  expect(screen.getByRole('table')).toBeTruthy();
  expect(screen.getByText('Beto')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Edit us-002' }));
  expect(screen.getByLabelText('Editing suspect').textContent).toBe('us-002');
  expect(screen.getAllByRole('switch')).toHaveLength(3);
  await user.click(screen.getByText('Cards', { selector: 'span' }));
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.getByRole('button', { name: 'Edit label placement for us-002' })).toBeTruthy();
});
