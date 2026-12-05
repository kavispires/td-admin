// @vitest-environment jsdom

import { makeSuspect, makeTestimony } from '@components/Daily/utils/games/daily-builders.test-utils';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ConfigProvider, theme } from 'antd';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { TestimonyDrawer } from './TestimonyDrawer';

vi.mock('@hooks/useQueryParams', () => ({
  useQueryParams: () => ({
    is: (_key: string, value: string) => value === 'group',
    addParam: vi.fn(),
    removeParam: vi.fn(),
  }),
}));
vi.mock('@components/Suspects/SuspectImageCard', () => ({ SuspectImageCard: () => null }));
vi.mock('lodash', async (original) => {
  const { default: actual } = await original<{ default: typeof import('lodash') }>();
  return {
    ...actual,
    default: actual,
    sample: (items: string[]) => items[0],
    sampleSize: (items: string[], count: number) => items.slice(0, count),
  };
});

const originalMatchMedia = window.matchMedia;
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
});
afterEach(cleanup);
afterAll(() => {
  vi.unstubAllGlobals();
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: originalMatchMedia });
});

function mount(count: number) {
  const addEntryToUpdate = vi.fn();
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <TestimonyDrawer
        addEntryToUpdate={addEntryToUpdate}
        answers={{}}
        questions={{ q1: makeTestimony('q1') }}
        suspects={Object.fromEntries(
          Array.from({ length: count }, (_, index) => {
            const id = `us-${index}`;
            return [id, makeSuspect(id)];
          }),
        )}
      />
    </ConfigProvider>,
  );
  return addEntryToUpdate;
}

const getStatus = () => screen.getByRole('img', { name: /^Current sample:/ });

it('updates ordered no/unrated/yes proportions and exposes percentages on hover', async () => {
  const save = mount(6);
  expect(getStatus().getAttribute('aria-label')).toBe('Current sample: No: 0%; Unrated: 100%; Yes: 0%');
  const groups = screen.getAllByRole('radiogroup');
  fireEvent.click(within(groups[0]).getByText('👎'));
  fireEvent.click(within(groups[1]).getByText('👎'));
  fireEvent.click(within(groups[2]).getByText('👍'));
  const description = 'No: 33%; Unrated: 50%; Yes: 17%';
  const bar = getStatus();
  expect(bar.getAttribute('aria-label')).toBe(`Current sample: ${description}`);
  const colors = theme.getDesignToken();
  const expected = [
    { width: (2 / 6) * 100, color: colors.colorError },
    { width: 50, color: colors.colorTextQuaternary },
    { width: (1 / 6) * 100, color: colors.colorSuccess },
  ];
  Array.from(bar.children).forEach((segment, index) => {
    expect(segment.getAttribute('style')).toContain(`width: ${expected[index].width}%`);
    const color = document.createElement('span');
    color.style.background = expected[index].color;
    expect(segment.getAttribute('style')).toContain(`background: ${color.style.background}`);
  });
  fireEvent.mouseOver(bar);
  expect((await screen.findByRole('tooltip')).textContent).toBe(description);
  expect(save).not.toHaveBeenCalled();
});

it('tracks bulk selections and resets using the actual size of the next sample', () => {
  const save = mount(8);
  fireEvent.click(within(screen.getAllByRole('radiogroup')[0]).getByText('👎'));
  fireEvent.click(screen.getByRole('button', { name: 'Set all ♾ to 👍' }));
  expect(getStatus().getAttribute('aria-label')).toBe('Current sample: No: 17%; Unrated: 0%; Yes: 83%');
  fireEvent.click(screen.getByRole('button', { name: 'Next Set' }));
  expect(save).toHaveBeenCalledWith('q1', {
    'us-0': [-4],
    'us-1': [4],
    'us-2': [4],
    'us-3': [4],
    'us-4': [4],
    'us-5': [4],
  });
  expect(getStatus().getAttribute('aria-label')).toBe('Current sample: No: 0%; Unrated: 100%; Yes: 0%');
  fireEvent.click(screen.getByRole('button', { name: 'Set all ♾ to 👎' }));
  expect(getStatus().getAttribute('aria-label')).toBe('Current sample: No: 100%; Unrated: 0%; Yes: 0%');
  fireEvent.click(within(screen.getAllByRole('radiogroup')[0]).getByText('♾'));
  expect(getStatus().getAttribute('aria-label')).toBe('Current sample: No: 50%; Unrated: 50%; Yes: 0%');
});

it('handles an empty sample without invalid percentages', async () => {
  mount(0);
  const bar = getStatus();
  expect(bar.getAttribute('aria-label')).toBe('Current sample: No suspects in the current sample');
  Array.from(bar.children).forEach((segment) => {
    expect(segment.getAttribute('style')).toContain('width: 0%');
  });
  fireEvent.focus(bar);
  expect((await screen.findByRole('tooltip')).textContent).toBe('No suspects in the current sample');
});
