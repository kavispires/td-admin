// @vitest-environment jsdom

import type { FirebaseDataDrawing } from '@components/Daily/utils/types';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDrawingsResourceData } from './useArteRuimDrawings';

const mocks = vi.hoisted(() => ({ useQueries: vi.fn(), useTDResource: vi.fn() }));

vi.mock('@hooks/useGetFirestoreDoc', () => ({ getDocQueryFunction: vi.fn() }));
vi.mock('@hooks/useTDResource', () => ({ useTDResource: mocks.useTDResource }));
vi.mock('@services/firebase', () => ({ printFirebase: vi.fn() }));
vi.mock('@tanstack/react-query', () => ({
  useQueries: mocks.useQueries,
  useQuery: () => ({ data: { drawingsPT: 1 } }),
}));

afterEach(cleanup);

it('loads legacy and indexed drawing keys together using their actual timestamps', () => {
  const cardId = 'a-468-pt';
  const playerId = 'artist-example';
  const legacyTimes = [1792534600000, 1792534601000, 1792534602000];
  const indexedTime = 1792534603248;
  const drawing: FirebaseDataDrawing = {
    cardId,
    id: cardId,
    drawing: '[[0,0],[1,1]]',
    level: 1,
    playerId,
    text: 'Example prompt',
  };
  mocks.useTDResource.mockReturnValue({ data: {}, isSuccess: true });
  mocks.useQueries.mockReturnValue([
    {
      isSuccess: true,
      data: {
        [`${cardId}::${legacyTimes[0]}`]: drawing,
        [`${cardId}:;${legacyTimes[1]}`]: drawing,
        [`${cardId};;${legacyTimes[2]}`]: drawing,
        [`${cardId};;${playerId};;${indexedTime}-2`]: drawing,
      },
    },
  ]);

  const { result } = renderHook(() => useDrawingsResourceData(true, 'pt'));
  const actual = result.current.drawings[cardId];
  expect(actual.drawings.map(({ createdAt }) => createdAt)).toEqual([...legacyTimes, indexedTime]);
  expect(actual.updatedAt).toBe(indexedTime);
  expect(result.current.drawingsPerArtist[0].lastDrawingAt).toBe(indexedTime);
});
