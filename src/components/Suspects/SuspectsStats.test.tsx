// @vitest-environment jsdom

import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { ConfigProvider } from 'antd';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import { SuspectsStats } from './SuspectsStats';

vi.mock('recharts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('recharts')>()),
  ResponsiveContainer: () => null,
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
const write = vi.fn();
afterEach(() => {
  cleanup();
  expect(write).not.toHaveBeenCalled();
  vi.clearAllMocks();
});

const first: SuspectCardData = {
  id: 'us-001',
  name: { pt: 'Alice', en: 'Alice' },
  persona: { pt: 'A detetive', en: 'The detective' },
  deck: 'adult',
  gender: 'female',
  race: 'black',
  age: '30-40',
  build: 'average',
  height: 'tall',
  features: ['longHair', 'glasses'],
};
const suspects: Dictionary<SuspectCardData> = {
  [first.id]: first,
  'us-002': { ...first, id: 'us-002', deck: 'kid', gender: 'male', age: '0-10', features: [] },
  'us-003': { ...first, id: 'us-003', deck: 'pet', gender: 'none', age: '0', features: [] },
  'us-004': { ...first, id: 'us-004', gender: 'male', age: '40-50', features: ['glasses'] },
};
const extended: Dictionary<SuspectExtendedInfoData> = {
  [first.id]: {
    ...createSuspectExtendedInfo(first.id),
    description: 'A detective',
    tags: ['clever', 'kind'],
    zodiacSign: 'aries',
    mbti: 'INTJ',
    alignment: 'lawful-good',
  },
  'us-003': createSuspectExtendedInfo('us-003'),
};

function query<T>(data: Dictionary<T>, dirty = false): UseResourceFirestoreDataReturnType<T> {
  return {
    data,
    isLoading: false,
    isSuccess: true,
    error: null,
    firestoreData: {},
    hasFirestoreData: false,
    isSaving: false,
    save: write,
    addEntryToUpdate: write,
    entriesToUpdate: {},
    isDirty: dirty,
  };
}

function dashboard(core = suspects, info = extended, dirty = false) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <SuspectsStats
        suspectsExtendedInfoQuery={query(info, dirty)}
        suspectsQuery={query(core, dirty)}
      />
    </ConfigProvider>
  );
}

function card(title: string) {
  const container = screen.getByText(title, { selector: '.ant-card-head-title' }).closest('.ant-card');
  if (!(container instanceof HTMLElement)) throw new Error(`Missing card: ${title}`);
  return within(container);
}

async function selectDeck(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByRole('combobox', { name: 'Analytics deck types' }));
  await user.click(screen.getByText(label, { selector: '.ant-select-item-option-content' }));
}

it('scopes every section to selected decks, retains scope on navigation, and resets to all', async () => {
  render(dashboard());
  const user = userEvent.setup();
  expect(screen.getByRole('status').textContent).toContain('Showing 4 of 4 profiles');
  await selectDeck(user, 'Adult (2)');
  await user.click(screen.getByRole('tab', { name: 'Overview' }));
  expect(screen.getByRole('status').textContent).toContain('Showing 2 of 4 profiles');
  await user.click(screen.getByRole('button', { name: 'Show Gender composition data table' }));
  expect(card('Gender composition').getByRole('table').textContent).toContain('Female150%');

  await user.click(screen.getByRole('tab', { name: 'Data coverage' }));
  const coverageRow = card('Coverage by field').getByText('Description').closest('tr');
  expect(coverageRow?.textContent).toContain('Descriptionextended1150%');

  await user.click(screen.getByRole('tab', { name: 'Distributions' }));
  await user.click(screen.getByRole('button', { name: 'Show Gender data table' }));
  expect(card('Gender').getByRole('table').textContent).toContain('Female150%');

  await user.click(screen.getByRole('tab', { name: 'Cross-references' }));
  expect(
    screen.getByRole('img', { name: 'Female / 30-40: 1 profiles; 100% of row (1), 100% of column (1)' }),
  ).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('Showing 2 of 4 profiles');
  await user.click(screen.getByRole('button', { name: 'Reset decks' }));
  expect(screen.getByRole('status').textContent).toContain('Showing 4 of 4 profiles');
  expect(screen.queryByRole('tab', { name: /compar/i })).toBeNull();
}, 15000);

it('supports multi-deck selection and explicit empty-cohort states', async () => {
  render(dashboard());
  const user = userEvent.setup();
  await selectDeck(user, 'Adult (2)');
  await user.click(screen.getByText('Kid (1)', { selector: '.ant-select-item-option-content' }));
  await user.click(screen.getByRole('tab', { name: 'Overview' }));
  expect(screen.getByRole('status').textContent).toContain('Showing 3 of 4 profiles');
  await user.click(screen.getByRole('button', { name: 'Reset decks' }));
  await selectDeck(user, 'Teen (0)');
  await user.click(screen.getByRole('tab', { name: 'Data coverage' }));
  expect(screen.getByText('No profiles match the selected decks')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('Showing 0 of 4 profiles');
  expect(screen.getAllByText('N/A')).toHaveLength(2);
  await user.click(screen.getByRole('button', { name: 'Reset decks' }));
  expect(card('Coverage by field').getByText('Description')).toBeTruthy();
}, 10000);

it('keeps missing extended records in coverage and reacts to current pending edits', async () => {
  const { rerender } = render(dashboard(suspects, {}));
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: 'Data coverage' }));
  expect(card('Coverage by field').getByText('Extended-info object').closest('tr')?.textContent).toContain(
    'extended040%',
  );
  rerender(dashboard(suspects, extended, true));
  expect(screen.getByText('Analytics include unsaved changes')).toBeTruthy();
  expect(card('Coverage by field').getByText('Extended-info object').closest('tr')?.textContent).toContain(
    'extended2250%',
  );
  expect(card('Coverage by field').getByText('Description').closest('tr')?.textContent).toContain(
    'extended1325%',
  );
});

it('changes cross-reference presets, axes, and normalization without changing records', async () => {
  render(dashboard());
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: 'Cross-references' }));
  await user.click(screen.getByRole('combobox', { name: 'Cross-reference preset' }));
  await user.click(screen.getByText('Features x Tags', { selector: '.ant-select-item-option-content' }));
  const cellLabel = 'Glasses / clever: 1 profiles; 50% of row (2), 100% of column (1)';
  expect(screen.getByLabelText(cellLabel).textContent).toBe('1');
  await user.click(screen.getByRole('combobox', { name: 'Cross-reference cell values' }));
  await user.click(screen.getByText('Row percentages', { selector: '.ant-select-item-option-content' }));
  expect(screen.getByLabelText(cellLabel).textContent).toBe('50%');
  await user.click(screen.getByRole('combobox', { name: 'Cross-reference cell values' }));
  await user.click(screen.getByText('Column percentages', { selector: '.ant-select-item-option-content' }));
  expect(screen.getByLabelText(cellLabel).textContent).toBe('100%');
  await user.click(screen.getByRole('combobox', { name: 'Cross-reference columns' }));
  await user.click(screen.getByText('Features', { selector: '.ant-select-item-option-content' }));
  expect(screen.getByText('Choose two different attributes')).toBeTruthy();
}, 15000);

it('exposes expanded personality and bilingual name data as accessible tables', async () => {
  render(dashboard());
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: 'Distributions' }));
  await user.click(screen.getByText('Personality and background', { selector: '.ant-collapse-title' }));
  await user.click(screen.getByRole('button', { name: 'Show Zodiac signs data table' }));
  expect(card('Zodiac signs').getByText('Aries').closest('tr')?.textContent).toBe('Aries125%');
  await user.click(screen.getByText('Names and content density', { selector: '.ant-collapse-title' }));
  await user.click(screen.getByText('Percentages', { selector: '.ant-segmented-item-label' }));
  await user.click(screen.getByRole('button', { name: 'Show Name initials by language data table' }));
  expect(card('Name initials by language').getByRole('table').textContent).toContain(
    'PortugueseEnglishA4 (100%)4 (100%)',
  );
}, 10000);

it('renders an empty loaded library without invalid coverage rates', () => {
  render(dashboard({}, {}));
  expect(screen.getByText('No suspect profiles available')).toBeTruthy();
  expect(screen.getAllByText('N/A')).toHaveLength(2);
  expect(screen.getByRole('combobox', { name: 'Analytics deck types' })).toBeTruthy();
});

it('shows current personality fields in Overview with deck scope, missing data, and pending inference edits', async () => {
  const { rerender } = render(dashboard());
  const user = userEvent.setup();
  for (const title of ['MBTI overview', 'Zodiac overview', 'Alignment overview']) {
    await user.click(screen.getByRole('button', { name: `Show ${title} data table` }));
    expect(card(title).getByText('Missing').closest('tr')?.textContent).toBe('Missing375%');
  }
  expect(card('MBTI overview').getByText('INTJ').closest('tr')?.textContent).toBe('INTJ125%');
  expect(card('Zodiac overview').getByText('Aries').closest('tr')?.textContent).toBe('Aries125%');
  expect(card('Alignment overview').getByText('Lawful good').closest('tr')?.textContent).toBe(
    'Lawful good125%',
  );
  await selectDeck(user, 'Adult (2)');
  await user.click(screen.getByRole('tab', { name: 'Overview' }));
  expect(card('MBTI overview').getByText('INTJ').closest('tr')?.textContent).toBe('INTJ150%');
  expect(card('Zodiac overview').getByText('Aries').closest('tr')?.textContent).toBe('Aries150%');
  expect(card('Alignment overview').getByText('Lawful good').closest('tr')?.textContent).toBe(
    'Lawful good150%',
  );
  rerender(
    dashboard(
      suspects,
      {
        ...extended,
        'us-004': {
          ...createSuspectExtendedInfo('us-004'),
          mbti: 'ENFP',
          zodiacSign: 'leo',
          alignment: 'chaotic-good',
        },
      },
      true,
    ),
  );
  expect(screen.getByText('Analytics include unsaved changes')).toBeTruthy();
  expect(card('MBTI overview').getByText('ENFP').closest('tr')?.textContent).toBe('ENFP150%');
  expect(card('Zodiac overview').getByText('Leo').closest('tr')?.textContent).toBe('Leo150%');
  expect(card('Alignment overview').getByText('Chaotic good').closest('tr')?.textContent).toBe(
    'Chaotic good150%',
  );
  for (const title of ['MBTI overview', 'Zodiac overview', 'Alignment overview']) {
    expect(card(title).queryByText('Missing')).toBeNull();
  }
}, 15000);
