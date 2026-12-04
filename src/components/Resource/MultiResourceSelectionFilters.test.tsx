// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { MultiResourceSelectionFilters } from './MultiResourceSelectionFilters';

type ChildrenProps = { children?: ReactNode };
vi.mock('@components/Layout', () => ({ SiderContent: ({ children }: ChildrenProps) => children }));
vi.mock('@components/Common/LanguageToggle', () => ({ LanguageToggle: () => null }));
vi.mock('antd', () => {
  const Container = ({ children }: ChildrenProps) => children;
  return {
    Badge: ({ count }: { count: number }) => <span>{count}</span>,
    Button: ({ children, onClick }: ChildrenProps & { onClick?: () => void }) => (
      <button
        onClick={onClick}
        type="button"
      >
        {children}
      </button>
    ),
    Divider: () => null,
    Form: Object.assign(Container, {
      useForm: () => [{ resetFields: vi.fn() }],
      Item: Container,
    }),
    Select: () => null,
    Space: Container,
    Tag: ({ children, onClose }: ChildrenProps & { onClose: () => void }) => (
      <span>
        {children}
        <button
          onClick={onClose}
          type="button"
        >
          Remove {children}
        </button>
      </span>
    ),
    Typography: { Title: Container, Text: Container },
  };
});

afterEach(cleanup);

function Harness() {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <>
      <button
        onClick={() => navigate('?resources=suspects&language=en&keep=yes')}
        type="button"
      >
        Next
      </button>
      <button
        onClick={() => navigate(-1)}
        type="button"
      >
        Back
      </button>
      <button
        onClick={() => navigate(1)}
        type="button"
      >
        Forward
      </button>
      <output>{search}</output>
      <MultiResourceSelectionFilters resourceNames={['items', 'suspects']} />
    </>
  );
}

it('derives visible selections from URL navigation, including Back/Forward, and preserves unrelated parameters', async () => {
  render(
    <MemoryRouter initialEntries={['?resources=items&language=pt&keep=yes']}>
      <Harness />
    </MemoryRouter>,
  );
  expect(screen.getByRole('button', { name: 'Remove items' })).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.queryByRole('button', { name: 'Remove items' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Remove suspects' })).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Remove items' })).toBeDefined());
  fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Remove suspects' })).toBeDefined());
  fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove suspects' })).toBeNull());
  expect(screen.getByRole('status').textContent).toContain('language=en');
  expect(screen.getByRole('status').textContent).toContain('keep=yes');
  expect(screen.getByRole('status').textContent).not.toContain('resources=');
});
