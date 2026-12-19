// @vitest-environment jsdom

import { makeSuspect, makeTestimony } from '@components/Daily/utils/games/daily-builders.test-utils';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ConfigProvider, theme } from 'antd';
import type { PropsWithChildren } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { type TestimoniesContentProps, TestimoniesTable } from './TestimoniesTable';

vi.mock('@hooks/useQueryParams', () => ({
  useQueryParams: () => ({ queryParams: new URLSearchParams(), addParam: vi.fn() }),
}));
vi.mock('@hooks/useTablePagination', () => ({ useTablePagination: () => false }));
vi.mock('@hooks/useTableExpandableRows', () => ({ useTableExpandableRows: () => ({}) }));
const mocks = vi.hoisted(() => ({ resource: vi.fn() }));
vi.mock('@hooks/useTDResource', () => ({
  useTDResource: mocks.resource,
  useTDResourceNonCollection: mocks.resource,
}));
vi.mock('./TestimonyAnswerExpandedRow', () => ({ TestimonyAnswerExpandedRow: () => null }));

const originalMatchMedia = window.matchMedia;
const crossReferenceNames = [
  'suspect-testimony-crossreference-mbti-pt',
  'suspect-testimony-crossreference-zodiac-pt',
  'suspect-testimony-crossreference-alignment-pt',
];
beforeEach(() => {
  vi.clearAllMocks();
  mocks.resource.mockImplementation((name: string) => {
    if (!crossReferenceNames.includes(name)) throw new Error(`Unexpected resource: ${name}`);
    return { data: [], isSuccess: true, isLoading: false, isError: false, error: null };
  });
});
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
afterEach(cleanup);
afterAll(() => {
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: originalMatchMedia });
});

function makeProps(): TestimoniesContentProps {
  return {
    data: {
      'ts-1': { 'us-1': [4, 1], 'us-2': [-4], 'us-3': [], 'us-4': [4], 'us-999': [4] },
    },
    questions: { 'ts-1': makeTestimony('ts-1') },
    suspects: {
      'us-1': makeSuspect('us-1'),
      'us-2': makeSuspect('us-2'),
      'us-3': makeSuspect('us-3'),
      'us-4': { ...makeSuspect('us-4'), deck: 'family' },
    },
    isLoading: false,
    isSuccess: true,
    error: null,
    hasNewData: false,
    isSaving: false,
    save: vi.fn(),
    addEntryToUpdate: vi.fn(),
    entriesToUpdate: {},
    isDirty: false,
  };
}

function Wrapper({ children }: PropsWithChildren) {
  return <ConfigProvider theme={{ token: { motion: false } }}>{children}</ConfigProvider>;
}

function expectGradient(
  cell: HTMLElement,
  token: ReturnType<typeof theme.getDesignToken>,
  bluePercentage: number,
) {
  const tag = cell.querySelector<HTMLElement>('.ant-tag');
  const expected = document.createElement('span').style;
  expected.background = `color-mix(in srgb, ${token.orange1}, ${token.blue1} ${bluePercentage}%)`;
  expected.borderColor = `color-mix(in srgb, ${token.orange3}, ${token.blue3} ${bluePercentage}%)`;
  expected.color = `color-mix(in srgb, ${token.orange7}, ${token.blue7} ${bluePercentage}%)`;
  expect(tag).not.toBeNull();
  expect(tag?.style.background).toBe(expected.background);
  expect(tag?.style.borderColor).toBe(expected.borderColor);
  expect(tag?.style.color).toBe(expected.color);
}

it('shows enough and incomplete eligible-suspect counts with a percentage only for enough answers', () => {
  const props = makeProps();
  render(<TestimoniesTable {...props} />, { wrapper: Wrapper });
  const cell = screen.getByRole('cell', { name: '2 67%Incomplete: 0' });
  expect(cell.querySelector('.ant-tag')?.textContent).toBe('67%');
});

it('updates coverage when answers or the available suspects change without replacing questions', () => {
  const props = makeProps();
  const { rerender } = render(<TestimoniesTable {...props} />, { wrapper: Wrapper });
  expect(screen.getByRole('cell', { name: '2 67%Incomplete: 0' })).toBeTruthy();
  const updatedData = { 'ts-1': { ...props.data['ts-1'], 'us-3': [4] } };
  rerender(
    <TestimoniesTable
      {...props}
      data={updatedData}
    />,
  );
  expect(screen.getByRole('cell', { name: '3 100%Incomplete: 0' })).toBeTruthy();
  rerender(
    <TestimoniesTable
      {...props}
      data={updatedData}
      suspects={{ ...props.suspects, 'us-5': makeSuspect('us-5') }}
    />,
  );
  expect(screen.getByRole('cell', { name: '3 75%Incomplete: 0' })).toBeTruthy();
  expect(props.addEntryToUpdate).not.toHaveBeenCalled();
});

it('shows an undefined coverage percentage honestly when no eligible suspects are available', () => {
  render(
    <TestimoniesTable
      {...makeProps()}
      suspects={{ 'us-4': { ...makeSuspect('us-4'), deck: 'family' } }}
    />,
    { wrapper: Wrapper },
  );
  expect(screen.getByRole('cell', { name: '0 N/AIncomplete: 0' })).toBeTruthy();
  expect(screen.getByText('N/A').getAttribute('style') ?? '').not.toContain('color-mix');
});

it.each([
  { name: 'light', algorithm: theme.defaultAlgorithm },
  { name: 'dark', algorithm: theme.darkAlgorithm },
])('uses an orange-to-blue gradient that stays stable during search in $name mode', ({ algorithm }) => {
  const base = makeProps();
  const props = {
    ...base,
    questions: {
      'ts-1': makeTestimony('ts-1'),
      'ts-2': makeTestimony('ts-2'),
      'ts-3': makeTestimony('ts-3'),
    },
    data: {
      'ts-1': { 'us-1': [4], 'us-2': [-4], 'us-3': [4] },
      'ts-2': base.data['ts-1'],
      'ts-3': { 'us-1': [4] },
    },
  };
  const { rerender } = render(
    <ConfigProvider theme={{ algorithm, token: { motion: false } }}>
      <TestimoniesTable {...props} />
    </ConfigProvider>,
  );
  const token = theme.getDesignToken({ algorithm });
  [
    { name: '1 33%Incomplete: 0', bluePercentage: 0 },
    { name: '2 67%Incomplete: 0', bluePercentage: 50 },
    { name: '3 100%Incomplete: 0', bluePercentage: 100 },
  ].forEach(({ name, bluePercentage }) => {
    expectGradient(screen.getByRole('cell', { name }), token, bluePercentage);
  });
  fireEvent.change(screen.getByPlaceholderText('Search questions by text or ID...'), {
    target: { value: 'ts-2' },
  });
  expect(screen.queryByRole('cell', { name: '3 100%Incomplete: 0' })).toBeNull();
  expectGradient(screen.getByRole('cell', { name: '2 67%Incomplete: 0' }), token, 50);
  rerender(
    <ConfigProvider theme={{ algorithm, token: { motion: false } }}>
      <TestimoniesTable
        {...props}
        data={{ ...props.data, 'ts-2': { 'us-1': [4], 'us-2': [-4], 'us-3': [4] } }}
      />
    </ConfigProvider>,
  );
  expectGradient(screen.getByRole('cell', { name: '3 100%Incomplete: 0' }), token, 100);
});

it('uses the midpoint color when every question has the same answer count', () => {
  render(<TestimoniesTable {...makeProps()} />, { wrapper: Wrapper });
  const token = theme.getDesignToken();
  expectGradient(screen.getByRole('cell', { name: '2 67%Incomplete: 0' }), token, 50);
});

it('counts complete absolute weights and matches Incomplete+ plus Incomplete− without empty or mixed answers', () => {
  const props = makeProps();
  const adults = Object.fromEntries(
    Array.from({ length: 9 }, (_, index) => {
      const id = `us-${index + 1}`;
      return [id, makeSuspect(id)];
    }),
  );
  render(
    <TestimoniesTable
      {...props}
      data={{
        'ts-1': {
          'us-1': [-4, 3],
          'us-2': [-4],
          'us-3': [3],
          'us-4': [2, -2],
          'us-5': [0],
          'us-6': [],
          'us-8': [-3],
          'us-9': [1, -1],
          'us-10': [32],
          'us-999': [32],
        },
      }}
      suspects={{ ...adults, 'us-10': { ...makeSuspect('us-10'), deck: 'pet' } }}
    />,
    { wrapper: Wrapper },
  );
  const cell = screen.getByRole('cell', { name: '3 33%Incomplete: 2' });
  expect(cell.querySelectorAll('.ant-tag')).toHaveLength(1);
});

it('derives the Info column from all three cross-reference resources without fetching retired metadata', () => {
  const record = (id: string) => ({
    id,
    name: id,
    description: '',
    relatedTestimonyIds: ['ts-1', 'ts-1'],
  });
  mocks.resource.mockImplementation((name: string) => {
    if (!crossReferenceNames.includes(name)) throw new Error(`Unexpected resource: ${name}`);
    const data = name.endsWith('mbti-pt')
      ? [record('E')]
      : name.endsWith('zodiac-pt')
        ? { arbitraryKey: record('aries') }
        : [record('lawful'), record('good'), record('neutral')];
    return { data, isSuccess: true, isLoading: false, isError: false, error: null };
  });
  render(<TestimoniesTable {...makeProps()} />, { wrapper: Wrapper });
  expect(screen.getByText('MBTI:').parentElement?.textContent).toBe('MBTI: E');
  expect(screen.getByText('Zodiac:').parentElement?.textContent).toBe('Zodiac: aries');
  expect(screen.getByText('Alignment:').parentElement?.textContent).toBe('Alignment: lawful, good');
  expect(mocks.resource.mock.calls.map(([name]) => name)).toEqual(crossReferenceNames);
});

it.each([
  { name: 'loading', isSuccess: false, isLoading: true, isError: false, label: 'Loading...' },
  { name: 'failed', isSuccess: false, isLoading: true, isError: true, label: 'Error loading info' },
])('reports a $name cross-reference instead of displaying partial Info', (status) => {
  mocks.resource.mockImplementation((name: string) => {
    if (!crossReferenceNames.includes(name)) throw new Error(`Unexpected resource: ${name}`);
    return {
      data: [],
      isSuccess: true,
      isLoading: false,
      isError: false,
      ...(name.endsWith('alignment-pt') ? status : {}),
    };
  });
  render(<TestimoniesTable {...makeProps()} />, { wrapper: Wrapper });
  expect(screen.getByText(status.label)).toBeTruthy();
});
