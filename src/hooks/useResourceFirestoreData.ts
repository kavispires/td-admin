import { firestoreDocKey } from '@services/firestoreQueryKeys';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deserializeFirestoreData, serializeFirestoreData } from '@utils/firestore';
import { App } from 'antd';
import { cloneDeep, isEmpty, isEqual, mapValues, omit } from 'lodash';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGetFirestoreDoc } from './useGetFirestoreDoc';
import { useTDResource } from './useTDResource';
import { updateQueryFunction } from './useUpdateFirestoreDoc';

export type UseResourceFirestoreDataProps<TDRData, TDRSerializedData = TDRData> = {
  /** Published resource filename, without its extension. */
  tdrResourceName: string;
  /** Staging document ID within the tdr collection. */
  firestoreDocId: string;
  /** Store each staging entry as JSON, preserving the existing document format. */
  serialize?: boolean;
  /** Transform the published resource independently of the staging format. */
  deserializer?: (data: Dictionary<TDRSerializedData>) => Dictionary<TDRData>;
};

export type UseResourceFirestoreDataReturnType<TDRData> = {
  data: Dictionary<TDRData>;
  isLoading: boolean;
  /** Both source snapshots are usable, even if a later network refresh failed. */
  isSuccess: boolean;
  /** Blocking load/decode failure; background network failures are notified separately. */
  error: ResponseError;
  firestoreData: Dictionary<TDRData> | undefined;
  hasFirestoreData: boolean;
  isSaving: boolean;
  save: () => void;
  addEntryToUpdate: (id: string, item: TDRData) => void;
  entriesToUpdate: Dictionary<TDRData>;
  isDirty: boolean;
};

type DraftSession<T> = { identity: string; entries: Dictionary<T> };
type SaveSnapshot<T> = DraftSession<T> & { docId: string; serialize: boolean };

class ResourceDecodeError extends Error {}

function decodeResource<T>(decode: () => T): T {
  try {
    return decode();
  } catch (error) {
    throw new ResourceDecodeError(error instanceof Error ? error.message : String(error), { cause: error });
  }
}

function sameEntry(left: unknown, right: unknown) {
  const comparable = (value: unknown) =>
    value !== null && typeof value === 'object' && 'updatedAt' in value ? omit(value, ['updatedAt']) : value;
  return isEqual(comparable(left), comparable(right));
}

function readStagingEntries<T>(raw: Dictionary<unknown> | null, serialized: boolean): Dictionary<T> {
  if (!serialized) return (raw ?? {}) as Dictionary<T>;
  const strings = mapValues(raw ?? {}, (value) => {
    if (typeof value !== 'string') throw new Error('Expected JSON-encoded staging entries.');
    return value;
  });
  return deserializeFirestoreData<T>(strings);
}

/**
 * Overlays published, staged, and local entries. Saves acknowledge only their
 * snapshot, so editing during a write cannot discard newer local changes.
 */
export function useResourceFirestoreData<TDRData = PlainObject, TDRSerializedData = TDRData>({
  tdrResourceName,
  firestoreDocId,
  serialize = false,
  deserializer,
}: UseResourceFirestoreDataProps<TDRData, TDRSerializedData>): UseResourceFirestoreDataReturnType<TDRData> {
  const { notification } = App.useApp();
  const queryClient = useQueryClient();
  const identity = JSON.stringify([tdrResourceName, firestoreDocId, serialize]);
  const [session, setSession] = useState<DraftSession<TDRData>>({ identity, entries: {} });
  const inFlight = useRef<SaveSnapshot<TDRData> | null>(null);
  const selectStaging = useCallback(
    (raw: Dictionary<unknown> | null) => decodeResource(() => readStagingEntries<TDRData>(raw, serialize)),
    [serialize],
  );
  const selectPublished = useMemo(
    () =>
      deserializer
        ? (raw: Dictionary<TDRSerializedData>) => decodeResource(() => deserializer(raw))
        : undefined,
    [deserializer],
  );
  const tdrQuery = useTDResource<TDRData, TDRSerializedData>(tdrResourceName, {
    select: selectPublished,
  });
  const firestoreQuery = useGetFirestoreDoc<Dictionary<unknown>, Dictionary<TDRData>>('tdr', firestoreDocId, {
    select: selectStaging,
  });
  const baseline = useMemo(
    () => ({ ...tdrQuery.data, ...firestoreQuery.data }),
    [tdrQuery.data, firestoreQuery.data],
  );
  const entries = session.identity === identity ? session.entries : {};
  const publishedReady =
    tdrQuery.isSuccess || (tdrQuery.isRefetchError && !(tdrQuery.error instanceof ResourceDecodeError));
  const stagingReady =
    firestoreQuery.isSuccess ||
    (firestoreQuery.isRefetchError && !(firestoreQuery.error instanceof ResourceDecodeError));
  const isSuccess = Boolean(publishedReady && stagingReady);
  const refreshError =
    publishedReady && tdrQuery.isRefetchError
      ? tdrQuery.error
      : stagingReady && firestoreQuery.isRefetchError
        ? firestoreQuery.error
        : null;

  useEffect(() => {
    if (refreshError) {
      notification.error({
        title: `${firestoreDocId} refresh failed; showing cached data`,
        description: refreshError.message,
      });
    }
  }, [firestoreDocId, notification, refreshError]);

  const mutation = useMutation({
    onMutate: (snapshot: SaveSnapshot<TDRData>) =>
      queryClient.cancelQueries({ queryKey: firestoreDocKey('tdr', snapshot.docId), exact: true }),
    mutationFn: async (snapshot: SaveSnapshot<TDRData>) => {
      const payload = snapshot.serialize ? serializeFirestoreData(snapshot.entries) : snapshot.entries;
      await updateQueryFunction('tdr', snapshot.docId, payload);
      return payload;
    },
    onSuccess: async (payload, snapshot) => {
      const queryKey = firestoreDocKey('tdr', snapshot.docId);
      queryClient.setQueryData<Dictionary<unknown> | null>(queryKey, (previous) => ({
        ...previous,
        ...payload,
      }));
      setSession((current) => {
        if (current.identity !== snapshot.identity) return current;
        const remaining = { ...current.entries };
        for (const [id, submitted] of Object.entries(snapshot.entries)) {
          if (sameEntry(remaining[id], submitted)) delete remaining[id];
        }
        return { ...current, entries: remaining };
      });
      notification.success({ title: `${snapshot.docId} updated` });
      await queryClient.invalidateQueries({ queryKey, exact: true });
    },
    onError: (error, snapshot) => {
      if (identity === snapshot.identity) {
        setSession((current) => {
          if (current.identity !== snapshot.identity) return current;
          const remaining = { ...current.entries };
          for (const [id, entry] of Object.entries(remaining)) {
            if (sameEntry(entry, baseline[id])) delete remaining[id];
          }
          return { ...current, entries: remaining };
        });
      }
      notification.error({ title: `${snapshot.docId} update failed`, description: error.message });
    },
    onSettled: (_data, _error, snapshot) => {
      if (inFlight.current === snapshot) inFlight.current = null;
    },
  });

  const data = useMemo(
    () => cloneDeep(isSuccess ? { ...baseline, ...entries } : {}),
    [baseline, entries, isSuccess],
  );
  const addEntryToUpdate = useCallback(
    (id: string, item: TDRData) => {
      const copy = cloneDeep(item);
      const entry =
        copy && typeof copy === 'object' && 'updatedAt' in copy ? { ...copy, updatedAt: Date.now() } : copy;
      const pending = inFlight.current;
      const submitted = pending?.identity === identity && Object.hasOwn(pending.entries, id);
      setSession((previous) => {
        const current = previous.identity === identity ? previous.entries : {};
        if (!submitted && sameEntry(entry, baseline[id])) {
          if (!Object.hasOwn(current, id)) return previous;
          const next = { ...current };
          delete next[id];
          return { identity, entries: next };
        }
        if (sameEntry(entry, current[id])) return previous;
        return { identity, entries: { ...current, [id]: entry } };
      });
    },
    [baseline, identity],
  );
  const save = useCallback(() => {
    if (inFlight.current) {
      notification.warning({ title: 'A save is already in progress' });
      return;
    }
    if (!isSuccess) {
      notification.error({ title: 'Load the resource successfully before saving' });
      return;
    }
    if (isEmpty(entries)) {
      notification.info({ title: 'No pending changes to save' });
      return;
    }
    const snapshot = { identity, docId: firestoreDocId, serialize, entries: cloneDeep(entries) };
    inFlight.current = snapshot;
    mutation.mutate(snapshot);
  }, [entries, firestoreDocId, identity, isSuccess, mutation.mutate, notification, serialize]);

  return {
    data,
    isLoading: tdrQuery.isLoading || firestoreQuery.isLoading,
    isSuccess,
    error: (!publishedReady && tdrQuery.error) || (!stagingReady && firestoreQuery.error) || null,
    firestoreData: firestoreQuery.data,
    hasFirestoreData: !isEmpty(firestoreQuery.data),
    isSaving: mutation.isPending && mutation.variables?.identity === identity,
    save,
    addEntryToUpdate,
    entriesToUpdate: entries,
    isDirty: !isEmpty(entries),
  };
}
