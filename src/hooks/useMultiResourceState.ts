import { type UseQueryResult, useQueries } from '@tanstack/react-query';
import {
  getConverterEntries,
  getResourceFilename,
  getResourceSelectionError,
  resourceQueryOptions,
} from '@utils/resource';
import { useCallback, useMemo } from 'react';
import { useBaseUrl } from './useBaseUrl';

/** Loads complete Converter selections; one failed source prevents exporting partial results. */
export function useMultiResourceState(resourceNames: string[], language: string | null) {
  const { getUrl } = useBaseUrl('resources');
  const selectionKey = JSON.stringify(resourceNames);
  const names: string[] = useMemo(() => JSON.parse(selectionKey), [selectionKey]);
  const selectionError = useMemo(() => getResourceSelectionError(names, language), [names, language]);
  const queries = useMemo(
    () =>
      selectionError
        ? []
        : names.map((name) => ({
            ...resourceQueryOptions(getUrl(getResourceFilename(name, language))),
            select: (data: unknown) => getConverterEntries(data, name),
          })),
    [names, language, selectionError, getUrl],
  );
  const combine = useCallback(
    (results: UseQueryResult<Dictionary<unknown>[], Error>[]) => {
      const resources = results.map((query, index) => ({
        resourceName: names[index],
        language,
        data: query.data,
        isLoading: query.isLoading,
        error: query.error,
      }));
      const error = selectionError ?? results.find((result) => result.error)?.error ?? null;
      const hasAllData = !error && results.length > 0 && results.every((result) => result.isSuccess);
      const mergedData = hasAllData
        ? resources
            .flatMap((resource) =>
              (resource.data ?? []).map(
                (entry): Dictionary<unknown> => ({ ...entry, _source: resource.resourceName }),
              ),
            )
            .sort((a: Dictionary<unknown>, b: Dictionary<unknown>) =>
              String(a.id ?? '').localeCompare(String(b.id ?? '')),
            )
        : [];
      return {
        resourceNames: names,
        language,
        resources,
        mergedData,
        isLoading: results.some((result) => result.isLoading),
        hasAllData,
        error,
        enabled: !selectionError && names.length > 0,
      };
    },
    [names, language, selectionError],
  );

  return useQueries({ queries, combine });
}
