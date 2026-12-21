import { FirebaseError } from 'firebase/app';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  type ArchiveDirectory,
  readDailyArchiveDocuments,
  readDailyArchiveFolder,
  writeDailyArchiveFiles,
} from './dailyArchiveIO';

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  doc: vi.fn(),
  query: vi.fn(),
  getDocsFromServer: vi.fn(),
  getDocFromServer: vi.fn(),
}));

vi.mock('@services/firebase', () => ({ firestore: {} }));
vi.mock('firebase/firestore', () => ({
  ...mocks,
  documentId: () => 'documentId',
  orderBy: (field: string) => ['orderBy', field],
  startAt: (key: string) => ['startAt', key],
  startAfter: (key: string) => ['startAfter', key],
  endAt: (key: string) => ['endAt', key],
  limit: (size: number) => ['limit', size],
}));

beforeEach(() => vi.resetAllMocks());

it('pages through the inclusive date window and identifies missing dates', async () => {
  const firstPage = Array.from({ length: 50 }, (_, index) => {
    const date = new Date(Date.UTC(2024, 4, index + 1)).toISOString().slice(0, 10);
    return { id: date, data: () => ({ id: date }) };
  });
  mocks.collection.mockReturnValue('diario');
  mocks.getDocsFromServer.mockResolvedValueOnce({ docs: firstPage, size: 50 });
  mocks.getDocsFromServer.mockResolvedValueOnce({ docs: [], size: 0 });

  const { documents, missing } = await readDailyArchiveDocuments('2024-06-20', vi.fn());
  expect(documents.size).toBe(50);
  expect(missing).toEqual(['2024-06-20']);
  expect(mocks.query).toHaveBeenNthCalledWith(
    1,
    'diario',
    ['orderBy', 'documentId'],
    ['startAt', '2024-05-01'],
    ['endAt', '2024-06-20'],
    ['limit', 50],
  );
  expect(mocks.query).toHaveBeenNthCalledWith(
    2,
    'diario',
    ['orderBy', 'documentId'],
    ['startAfter', '2024-06-19'],
    ['endAt', '2024-06-20'],
    ['limit', 50],
  );
  await expect(readDailyArchiveDocuments('2999-01-01', vi.fn())).rejects.toThrow('Choose a date');
  expect(mocks.getDocsFromServer).toHaveBeenCalledTimes(2);
});

it('uses individual document reads if rules block listing, but surfaces failed reads', async () => {
  mocks.collection.mockReturnValue('diario');
  mocks.getDocsFromServer.mockRejectedValue(new FirebaseError('permission-denied', 'Listing not allowed'));
  mocks.getDocFromServer.mockResolvedValueOnce({ id: '2024-05-01', exists: () => true, data: () => ({}) });
  mocks.getDocFromServer.mockResolvedValueOnce({ id: '2024-05-02', exists: () => false });
  const { documents, missing } = await readDailyArchiveDocuments('2024-05-02', vi.fn());
  expect([...documents.keys()]).toEqual(['2024-05-01']);
  expect(missing).toEqual(['2024-05-02']);
  expect(mocks.doc.mock.calls).toEqual([
    ['diario', '2024-05-01'],
    ['diario', '2024-05-02'],
  ]);

  mocks.getDocFromServer.mockRejectedValue(new FirebaseError('unavailable', 'Server offline'));
  await expect(readDailyArchiveDocuments('2024-05-01', vi.fn())).rejects.toThrow('Server offline');
});

it('reads without writing and refuses to apply a preview if an archive file has changed', async () => {
  const name = 'daily-archive-arte-ruim-100.json';
  const read = vi.fn().mockResolvedValue('{}');
  const write = vi.fn();
  const close = vi.fn();
  const open = vi.fn().mockResolvedValue({
    getFile: async () => ({ text: read }),
    createWritable: async () => ({ write, close }),
  });
  const directory: ArchiveDirectory = {
    name: 'archive',
    values: async function* () {
      yield { kind: 'file', name, isSameEntry: async () => false };
    },
    getFileHandle: open,
  };
  const before = await readDailyArchiveFolder(directory);
  expect(write).not.toHaveBeenCalled();

  const changes = new Map([[name, { content: '{"1":{}}' }]]);
  read.mockResolvedValueOnce('{"0":{}}');
  await expect(writeDailyArchiveFiles(directory, before, changes)).rejects.toThrow('changed after preview');
  expect(open).not.toHaveBeenCalledWith(name, { create: true });

  await writeDailyArchiveFiles(directory, before, changes);
  expect(write).toHaveBeenCalledExactlyOnceWith('{"1":{}}');
  expect(close).toHaveBeenCalledOnce();
});
