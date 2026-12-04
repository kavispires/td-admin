import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDocQueryFunction } from './useGetFirestoreDoc';

const mocks = vi.hoisted(() => ({ getDoc: vi.fn() }));
vi.mock('@services/firebase', () => ({ firestore: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (_firestore: unknown, path: string) => path,
  getDoc: mocks.getDoc,
}));
afterEach(() => vi.clearAllMocks());

describe('Firestore document reads', () => {
  it('represents a missing document as null rather than a fabricated structured value', async () => {
    mocks.getDoc.mockResolvedValue({ data: () => undefined });
    const client = new QueryClient();
    const result = await client.fetchQuery({
      queryKey: ['firestore', 'diario', 'missing'],
      queryFn: getDocQueryFunction<{ id: string }>('diario', 'missing'),
    });
    expect(result).toBeNull();
    client.clear();
  });

  it('leaves valid empty dictionaries intact and propagates permission failures', async () => {
    mocks.getDoc.mockResolvedValueOnce({ data: () => ({}) });
    expect(await getDocQueryFunction<Dictionary<string>>('tdr', 'items')()).toEqual({});
    mocks.getDoc.mockRejectedValueOnce(new Error('Permission denied'));
    await expect(getDocQueryFunction('tdr', 'items')()).rejects.toThrow('Permission denied');
  });
});
