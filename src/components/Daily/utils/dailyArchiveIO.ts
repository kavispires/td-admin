import { firestore } from '@services/firebase';
import { FirebaseError } from 'firebase/app';
import {
  collection,
  doc,
  documentId,
  endAt,
  getDocFromServer,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  startAfter,
  startAt,
} from 'firebase/firestore';
import { ARCHIVE_START, isArchiveDate, isDailyArchiveFile, lastPublishedDate } from './dailyArchivePlan';

const PAGE_SIZE = 50;
const READ_CONCURRENCY = 10;

export type ArchiveDirectory = Pick<FileSystemDirectoryHandle, 'name' | 'getFileHandle'> & {
  /** Iterates directory entries without opening unrelated files. */
  values: () => AsyncIterable<FileSystemHandle>;
};

export async function readDailyArchiveDocuments(cutoff: string, onProgress: (count: number) => void) {
  if (!isArchiveDate(cutoff) || cutoff < ARCHIVE_START || cutoff > lastPublishedDate()) {
    throw new Error(`Choose a date between ${ARCHIVE_START} and ${lastPublishedDate()}.`);
  }
  const dates: string[] = [];
  for (const date = new Date(`${ARCHIVE_START}T00:00:00Z`); ; date.setUTCDate(date.getUTCDate() + 1)) {
    const key = date.toISOString().slice(0, 10);
    if (key > cutoff) break;
    dates.push(key);
  }

  const documents = new Map<string, unknown>();
  const source = collection(firestore, 'diario');
  let cursor: string | undefined;
  try {
    do {
      const page = await getDocsFromServer(
        query(
          source,
          orderBy(documentId()),
          cursor ? startAfter(cursor) : startAt(ARCHIVE_START),
          endAt(cutoff),
          limit(PAGE_SIZE),
        ),
      );
      for (const entry of page.docs) {
        if (isArchiveDate(entry.id)) documents.set(entry.id, entry.data());
      }
      onProgress(documents.size);
      cursor = page.size === PAGE_SIZE ? page.docs.at(-1)?.id : undefined;
    } while (cursor);
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'permission-denied') throw error;

    // Rules can permit individual reads without allowing collection queries.
    documents.clear();
    for (let index = 0; index < dates.length; index += READ_CONCURRENCY) {
      const batch = await Promise.all(
        dates.slice(index, index + READ_CONCURRENCY).map((date) => getDocFromServer(doc(source, date))),
      );
      for (const entry of batch) {
        if (entry.exists()) documents.set(entry.id, entry.data());
      }
      onProgress(documents.size);
    }
  }

  if (!documents.size) throw new Error(`No Diário documents found from ${ARCHIVE_START} through ${cutoff}.`);
  return { documents, missing: dates.filter((date) => !documents.has(date)) };
}

export async function readDailyArchiveFolder(directory: ArchiveDirectory) {
  const files = new Map<string, string>();
  for await (const entry of directory.values()) {
    if (entry.kind === 'file' && isDailyArchiveFile(entry.name)) {
      const handle = await directory.getFileHandle(entry.name);
      files.set(entry.name, await (await handle.getFile()).text());
    }
  }
  return files;
}

/** Revalidates the preview before writing and reports any files already written on failure. */
export async function writeDailyArchiveFiles(
  directory: ArchiveDirectory,
  originals: ReadonlyMap<string, string>,
  changes: ReadonlyMap<string, { content: string }>,
) {
  const current = await readDailyArchiveFolder(directory);
  if (current.size !== originals.size || [...current].some(([name, text]) => originals.get(name) !== text)) {
    throw new Error('The local archive changed after preview. Run the preview again before saving.');
  }
  const written: string[] = [];
  for (const [name, { content }] of changes) {
    try {
      const handle = await directory.getFileHandle(name, { create: true });
      const writable = await handle.createWritable();
      try {
        await writable.write(content);
        await writable.close();
      } catch (error) {
        await writable.abort().catch(() => undefined);
        throw error;
      }
      written.push(name);
    } catch (error) {
      throw new Error(
        `Could not write ${name}: ${error instanceof Error ? error.message : String(error)}. ${
          written.length ? `Already written: ${written.join(', ')}.` : 'No files were successfully written.'
        } Run a new preview before retrying.`,
      );
    }
  }
}
