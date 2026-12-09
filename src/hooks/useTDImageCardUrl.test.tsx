// @vitest-environment jsdom

import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useTDImageCardUrl } from './useTDImageCardUrl';

beforeEach(() => {
  vi.stubEnv('VITE__TD_BASE_URL', 'https://assets.invalid/');
  vi.stubEnv('VITE__TD_IMAGES', '/cards/images/');
  vi.stubEnv('VITE__TD_IMAGES_DECKS', '/decks/images/');
  vi.stubEnv('VITE__TD_CLASSIC', '/classic/images/');
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it('switches libraries when the card ID changes', () => {
  const { result, rerender } = renderHook(({ cardId }) => useTDImageCardUrl(cardId), {
    initialProps: { cardId: 'td-1-42' },
  });
  expect(result.current).toBe('https://assets.invalid/decks/images/td/1/42.jpg');

  rerender({ cardId: 'cnt-42' });
  expect(result.current).toBe('https://assets.invalid/cards/images/cnt/42.jpg');
});

it('keeps classic images in the classic library, including TD-prefixed IDs', () => {
  const { result } = renderHook(() => useTDImageCardUrl('td-1-42', 'classic'));
  expect(result.current).toBe('https://assets.invalid/classic/images/td/1/42.jpg');
});

it('preserves custom image extensions', () => {
  const { result } = renderHook(() => useTDImageCardUrl('td-1-42', 'images', 'png'));
  expect(result.current).toBe('https://assets.invalid/decks/images/td/1/42.png');
});

it('reports missing decks configuration rather than using the other images library', () => {
  vi.stubEnv('VITE__TD_IMAGES_DECKS', '');
  expect(() => renderHook(() => useTDImageCardUrl('td-1-42'))).toThrow('library folder');
});
