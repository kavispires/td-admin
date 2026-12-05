// @vitest-environment jsdom

import {
  makeSuspect,
  makeTestimony,
  resetRandomness,
} from '@components/Daily/utils/games/daily-builders.test-utils';
import {
  type DailyInvestigacaoEntry,
  useDailyInvestigacaoGames,
} from '@components/Daily/utils/games/daily-investigacao';
import { getToday } from '@components/Daily/utils/utils';
import type { TestimonyAnswers } from '@components/Testimonies/hooks/useTestimoniesResource';
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { CrimeReasonData, SuspectCardData } from '@types';
import { ConfigProvider } from 'antd';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { EspionagemSimulator } from './EspionagemSimulator';

const mocks = vi.hoisted(() => ({
  resource: vi.fn(),
  entries: vi.fn<(entries: Dictionary<DailyInvestigacaoEntry>) => void>(),
}));
vi.mock('@hooks/useTDResource', () => ({ useTDResource: mocks.resource }));
vi.mock('@hooks/useResourceFirestoreData', () => ({ useResourceFirestoreData: vi.fn() }));
vi.mock('@components/Suspects/SuspectImageCard', () => ({ SuspectImageCard: () => null }));
vi.mock('@components/Daily/utils/games/debug-daily', () => ({ debugDailyStore: { state: {} } }));
vi.mock('lodash', async (original) =>
  (await import('@components/Daily/utils/games/daily-builders.test-utils')).mockLodash(original),
);
vi.mock('@microlink/react-json-view', () => ({
  default: ({ src }: { src: Dictionary<DailyInvestigacaoEntry> }) => {
    mocks.entries(src);
    return null;
  },
}));

const featureNames = ['glasses', 'hat', 'beard', 'mustache', 'earrings', 'necklace', 'scarf', 'tie'];
const suspects: Dictionary<SuspectCardData> = Object.fromEntries(
  Array.from({ length: 32 }, (_, index) => {
    const id = `us-${index}`;
    return [
      id,
      {
        ...makeSuspect(
          id,
          featureNames.filter((_, bit) => (index + bit * 7) % (bit + 3) === 0),
        ),
        age: ['0', '18-21', '30-40', '60-70'][index % 4],
      },
    ];
  }),
);
const questions = Object.fromEntries(
  Array.from({ length: 5 }, (_, bit) => [`q${bit}`, makeTestimony(`q${bit}`)]),
);
const answers: Dictionary<TestimonyAnswers> = Object.fromEntries(
  Object.keys(questions).map((id, bit) => [
    id,
    Object.fromEntries(
      Object.keys(suspects).map((suspectId, index) => [suspectId, index & (1 << bit) ? [4] : [-4]]),
    ),
  ]),
);
const reasons: Dictionary<CrimeReasonData> = {
  general: { id: 'general', title: { pt: 'Motivo geral', en: 'General motive' }, feature: 'general' },
};
const dailyKey = ['generate-daily', 'investigacao', 1, 1, 1, 1, 1];
const disposals: (() => void)[] = [];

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
  resetRandomness();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-04T12:00:00Z'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
  mocks.resource.mockImplementation((name: string) => {
    let data: unknown;
    switch (name) {
      case 'suspects':
        data = suspects;
        break;
      case 'testimony-statements-pt':
        data = questions;
        break;
      case 'testimony-answers':
        data = answers;
        break;
      case 'crime-reasons':
        data = reasons;
        break;
      default:
        throw new Error(`Unexpected resource: ${name}`);
    }
    return { data, dataUpdatedAt: 1, isSuccess: true, isLoading: false };
  });
});
afterEach(() => {
  cleanup();
  disposals.splice(0).forEach((dispose) => {
    dispose();
  });
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const executions: QueryKey[] = [];
  const unsubscribe = client.getQueryCache().subscribe((event) => {
    if (
      event.type === 'updated' &&
      event.action.type === 'fetch' &&
      event.query.queryKey[0] === 'generate-daily'
    ) {
      executions.push([...event.query.queryKey]);
    }
  });
  disposals.push(() => {
    unsubscribe();
    client.clear();
  });
  const Wrapper = ({ children }: PropsWithChildren) => (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ConfigProvider>
  );
  const mount = () => render(<EspionagemSimulator />, { wrapper: Wrapper });
  return { client, executions, Wrapper, mount };
}

async function expectBatch(size: number, client: QueryClient) {
  await waitFor(() => {
    const generated = client.getQueriesData<{ errors: string[] }>({
      queryKey: ['generate-daily', 'investigacao'],
    });
    expect(generated.at(-1)?.[1]?.errors ?? []).toEqual([]);
    expect(Object.keys(mocks.entries.mock.lastCall?.[0] ?? {})).toHaveLength(size);
  });
}

it('generates a new query on every same-size rerun without regenerating on unrelated renders', async () => {
  const { client, executions, mount } = setup();
  const rendered = mount();
  await expectBatch(1, client);
  expect(executions).toHaveLength(1);
  rendered.rerender(<EspionagemSimulator />);
  expect(executions).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Re-run Simulation' }));
  await expectBatch(1, client);
  expect(executions).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Re-run Simulation' }));
  await expectBatch(1, client);
  expect(executions).toHaveLength(3);
  expect(new Set(executions.map((key) => JSON.stringify(key))).size).toBe(3);
});

it('generates fresh results when returning to a previously used batch size', async () => {
  const { client, executions, mount } = setup();
  mount();
  await expectBatch(1, client);
  const input = screen.getByRole('spinbutton');
  fireEvent.change(input, { target: { value: '2' } });
  fireEvent.blur(input);
  expect(executions).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Re-run Simulation' }));
  await expectBatch(2, client);
  expect(executions).toHaveLength(2);
  fireEvent.change(input, { target: { value: '1' } });
  fireEvent.blur(input);
  fireEvent.click(screen.getByRole('button', { name: 'Re-run Simulation' }));
  await expectBatch(1, client);
  expect(executions).toHaveLength(3);
});

it('isolates simulator runs and remounts without changing the normal daily query key or cache', async () => {
  const { client, executions, Wrapper, mount } = setup();
  const date = getToday();
  const cachedEntry: DailyInvestigacaoEntry = {
    id: date,
    number: 1,
    type: 'investigacao',
    setId: 'normal-daily-cache',
    culpritId: 'us-0',
    statements: [],
    additionalStatements: [],
    isNsfw: false,
    suspects: [],
    reason: reasons.general.title,
    level: 1,
  };
  const cached = { entries: { [date]: cachedEntry }, errors: [] };
  client.setQueryData(dailyKey, cached);
  const daily = renderHook(() => useDailyInvestigacaoGames(true, 'pt', 1, {}), { wrapper: Wrapper });
  expect(daily.result.current.entries[date].setId).toBe('normal-daily-cache');
  expect(executions).toHaveLength(0);
  const first = mount();
  await expectBatch(1, client);
  expect(executions).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Re-run Simulation' }));
  await expectBatch(1, client);
  expect(executions).toHaveLength(2);
  first.unmount();
  mount();
  await expectBatch(1, client);
  expect(executions).toHaveLength(3);
  expect(client.getQueryData(dailyKey)).toBe(cached);
  expect(daily.result.current.entries[date].setId).toBe('normal-daily-cache');
  expect(executions.every((key) => JSON.stringify(key) !== JSON.stringify(dailyKey))).toBe(true);
});
