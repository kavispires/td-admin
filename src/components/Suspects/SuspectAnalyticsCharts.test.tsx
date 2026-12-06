// @vitest-environment jsdom

import { cleanup, render, waitFor } from '@testing-library/react';
import { ConfigProvider, theme } from 'antd';
import type { ReactElement } from 'react';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { SuspectAnalyticsChart } from './SuspectAnalyticsCharts';
import { type AnalyticsDistribution, MISSING_CATEGORY } from './suspectAnalytics';

vi.mock('recharts', async (original) => {
  const actual = await original<typeof import('recharts')>();
  const { cloneElement } = await import('react');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width: number; height: number }> }) =>
      cloneElement(children, { width: 600, height: 300 }),
  };
});

beforeAll(() => {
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
afterAll(() => vi.unstubAllGlobals());

const distribution: AnalyticsDistribution = {
  total: 3,
  multiValue: false,
  omitted: 0,
  categories: [
    { key: 'first', label: 'First', count: 1, percent: 100 / 3 },
    { key: 'second', label: 'Second', count: 1, percent: 100 / 3 },
    { key: MISSING_CATEGORY, label: 'Missing', count: 1, percent: 100 / 3 },
  ],
};

function fills(container: HTMLElement) {
  return Array.from(container.querySelectorAll('.recharts-bar-rectangle path')).map((path) =>
    path.getAttribute('fill'),
  );
}

it.each([
  { name: 'light', algorithm: theme.defaultAlgorithm },
  { name: 'dark', algorithm: theme.darkAlgorithm },
])('renders colorful categories and neutral missing data in $name mode', async ({ algorithm }) => {
  const { container } = render(
    <ConfigProvider theme={{ algorithm }}>
      <SuspectAnalyticsChart
        colorful
        distribution={distribution}
        title="Overview colors"
      />
    </ConfigProvider>,
  );
  const token = theme.getDesignToken({ algorithm });
  await waitFor(
    () => expect(fills(container)).toEqual([token.blue7, token.green7, token.colorTextQuaternary]),
    { timeout: 5000 },
  );
});

it('preserves single-color graphs unless the Overview palette is requested', async () => {
  const { container } = render(
    <SuspectAnalyticsChart
      distribution={distribution}
      title="Existing graph"
    />,
  );
  const token = theme.getDesignToken();
  await waitFor(() => expect(fills(container)).toEqual(Array(3).fill(token.colorPrimary)), { timeout: 5000 });
});
