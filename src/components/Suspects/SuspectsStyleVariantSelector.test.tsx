// @vitest-environment jsdom

import { useQueryParams } from '@hooks/useQueryParams';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { SuspectsStyleVariantSelector } from './SuspectsStyleVariantSelector';

vi.mock('@components/Common', () => import('@components/Common/FilterEntries'));
beforeAll(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
});
afterEach(cleanup);

function Selector() {
  const { queryParams } = useQueryParams();
  return (
    <>
      <SuspectsStyleVariantSelector />
      <output aria-label="Query parameters">{queryParams.toString()}</output>
    </>
  );
}

it('selects ZT through the shared selector without clearing other query parameters', () => {
  render(
    <MemoryRouter initialEntries={['/?sortBy=name']}>
      <Selector />
    </MemoryRouter>,
  );
  expect(screen.getByRole('radio', { name: 'GB' }).getAttribute('checked')).not.toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'ZT' }));
  expect(screen.getByLabelText('Query parameters').textContent).toBe('sortBy=name&variant=zt');
});

it('restores ZT from the URL', () => {
  render(
    <MemoryRouter initialEntries={['/?variant=zt']}>
      <Selector />
    </MemoryRouter>,
  );
  expect(screen.getByRole('radio', { name: 'ZT' }).getAttribute('checked')).not.toBeNull();
});
