import type { FirebaseDataDrawing } from '@components/Daily/utils/types';
import { getDocQueryFunction } from '@hooks/useGetFirestoreDoc';
import { useTDResource } from '@hooks/useTDResource';
import { printFirebase } from '@services/firebase';
import { type QueryKey, type UseQueryOptions, useQueries, useQuery } from '@tanstack/react-query';
import type { DrawingData, DrawingEntryData } from '@types';
import { SEPARATOR } from '@utils/constants';
import { App } from 'antd';
import { isEmpty } from 'lodash';
import { useEffect, useMemo } from 'react';

/**
 * Custom hook for loading drawings.
 * @param enabled - Indicates whether the loading of drawings is enabled.
 * @param libraryCount - The number of libraries to load drawings from.
 * @param queryLanguage - The language for the query.
 * @returns The result of the useQueries hook.
 */
export function useLoadFirestoreDrawings(enabled: boolean, queryLanguage: Language) {
  type DataSuffixCounts = {
    drawingsPT: number;
    drawingsEN: number;
  };

  const DRAWING_SUFFIX_DATA = {
    pt: 'drawingsPT',
    en: 'drawingsEN',
  };

  const { notification } = App.useApp();
  // Step 1: Load suffix counts
  const suffixCountsQuery = useQuery<any, Error, DataSuffixCounts, QueryKey>({
    queryKey: ['data', 'suffixCounts'],
    queryFn: getDocQueryFunction<DataSuffixCounts>('data', 'suffixCounts'),
    enabled,
  });

  useEffect(() => {
    if (suffixCountsQuery.isSuccess) {
      printFirebase('Loaded data/suffixCounts');
    }
  }, [suffixCountsQuery.isSuccess]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only notify on error
  useEffect(() => {
    if (suffixCountsQuery.isError) {
      notification.error({
        title: 'Error loading data/suffixCounts',
        placement: 'bottomLeft',
      });
    }
  }, [suffixCountsQuery.isError]);

  const suffixData = DRAWING_SUFFIX_DATA[queryLanguage ?? 'pt'];

  const libraryCount = suffixCountsQuery.data?.[suffixData as keyof DataSuffixCounts] ?? 0;

  const docPrefix = `drawings${queryLanguage === 'pt' ? 'PT' : 'EN'}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: notification function shouldn't trigger
  const queries: UseQueryOptions[] = useMemo(() => {
    return new Array(libraryCount).fill(0).map((_, index) => {
      return {
        queryKey: ['data', `${docPrefix}${index + 1}`],
        queryFn: getDocQueryFunction('data', `${docPrefix}${index + 1}`),
        enabled: enabled && Boolean(libraryCount),
        onSuccess: () => {
          notification.info({
            title: `Data Drawings ${docPrefix}${index + 1} loaded`,
            placement: 'bottomLeft',
          });
        },
      };
    });
  }, [libraryCount, docPrefix, enabled]);

  return useQueries({ queries });
}

/** Reads the timestamp from legacy keys or from indexed keys that include an artist ID. */
function extractCreatedAt(key: string): number {
  const parts = key.split(/::|:;|;;/);
  const legacyTimestamp = parts.length === 2 ? /^\d+$/.exec(parts[1])?.[0] : undefined;
  const artistTimestamp = parts.length === 3 && parts[1] ? /^(\d+)(?:-\d+)?$/.exec(parts[2])?.[1] : undefined;
  const createdAt = Number(legacyTimestamp ?? artistTimestamp);
  if (Number.isSafeInteger(createdAt)) {
    return createdAt;
  }
  console.log('🔆 Invalid createdAt', key, createdAt);
  return 1619161200000;
}

export function useDrawingsResourceData(enabled: boolean, language: string) {
  const firestoreDrawingsQueries = useLoadFirestoreDrawings(enabled, language as Language);
  const tdrDrawingsQuery = useTDResource<DrawingData>(`arte-ruim-drawings-${language}`, { enabled });

  const isDrawingsLoading = firestoreDrawingsQueries.some((q) => q.isLoading);
  const isDrawingsSuccess = firestoreDrawingsQueries.every((q) => q.isSuccess);

  const drawings = useMemo(() => {
    if (!isDrawingsSuccess) return {};
    if (!tdrDrawingsQuery.isSuccess) return {};

    const allDrawings = tdrDrawingsQuery.data ?? {};

    (firestoreDrawingsQueries ?? []).forEach((drawingEntry) => {
      const drawingsLibrary = (drawingEntry.data ?? {}) as Record<string, FirebaseDataDrawing>;
      // Build entries for each available card possible
      Object.entries(drawingsLibrary).forEach(([key, dataDrawing]) => {
        const cardId = dataDrawing.cardId ?? dataDrawing.id;

        // Remove cards from "Level 5" or cards that were already used
        if (cardId?.includes('--')) {
          return;
        }

        // Skip empty drawings
        if (dataDrawing.drawing.trim().length < 10) {
          console.log('🔆 Empty drawing', cardId);
          return;
        }

        const createdAt = extractCreatedAt(key);
        const artistId = dataDrawing.playerId ?? 'unknown';
        const entryId = [cardId, artistId, createdAt].join(SEPARATOR);
        const drawingEntry: DrawingEntryData = {
          id: entryId,
          drawing: dataDrawing.drawing,
          artistId,
          createdAt,
        };

        if (allDrawings[cardId] === undefined) {
          allDrawings[cardId] = {
            id: cardId,
            text: dataDrawing.text,
            drawings: [drawingEntry],
            updatedAt: drawingEntry.createdAt,
          };
        } else {
          if (!allDrawings[cardId].drawings.some((d) => d.id === drawingEntry.id)) {
            allDrawings[cardId].drawings.push(drawingEntry);

            if (drawingEntry.createdAt > allDrawings[cardId].updatedAt) {
              allDrawings[cardId].updatedAt = drawingEntry.createdAt;
            }
          }
        }
      });
    });

    return allDrawings;
  }, [firestoreDrawingsQueries, isDrawingsSuccess, tdrDrawingsQuery.data, tdrDrawingsQuery.isSuccess]);

  const drawingsPerArtist = useMemo(() => {
    const artistTimestamps: Record<string, number[]> = {};

    // Collect all timestamps per artist
    Object.values(drawings).forEach((drawing) => {
      drawing.drawings.forEach((drawingEntry) => {
        const artistId = drawingEntry.artistId;
        if (!artistTimestamps[artistId]) {
          artistTimestamps[artistId] = [];
        }
        artistTimestamps[artistId].push(drawingEntry.createdAt);
      });
    });

    // Calculate stats for each artist
    return Object.entries(artistTimestamps).reduce(
      (acc: Record<string, DrawingPerArtist>, [artistId, timestamps]) => {
        // Get unique timestamps and sort them
        const uniqueTimestamps = [...new Set(timestamps)].sort((a, b) => a - b);
        const firstDrawingAt = uniqueTimestamps[0];
        const lastDrawingAt = uniqueTimestamps[uniqueTimestamps.length - 1];
        const secondToLastDrawingAt =
          uniqueTimestamps.length > 1 ? uniqueTimestamps[uniqueTimestamps.length - 2] : undefined;

        acc[artistId] = {
          artistId,
          drawingsCount: timestamps.length,
          firstDrawingAt,
          lastDrawingAt,
          daysBetweenLastTwoDrawings: secondToLastDrawingAt
            ? Math.floor((lastDrawingAt - secondToLastDrawingAt) / (1000 * 60 * 60 * 24))
            : undefined,
          daysSinceLastDraw: Math.floor((Date.now() - lastDrawingAt) / (1000 * 60 * 60 * 24)),
        };

        return acc;
      },
      {},
    );
  }, [drawings]);

  return {
    isLoading: isDrawingsLoading || tdrDrawingsQuery.isLoading,
    error: tdrDrawingsQuery.error,
    hasResponseData: !isEmpty(drawings),
    hasFirestoreData: firestoreDrawingsQueries.some((q) => !isEmpty(q.data)),
    drawings,
    drawingsPerArtist: Object.values(drawingsPerArtist),
    dataUpdatedAt: tdrDrawingsQuery.dataUpdatedAt,
  };
}

export type DrawingPerArtist = {
  artistId: string;
  drawingsCount: number;
  firstDrawingAt: DateMilliseconds;
  lastDrawingAt: DateMilliseconds;
  /**
   * Number of days between the last and second-to-last drawing
   */
  daysBetweenLastTwoDrawings?: number;
  /**
   * Number of days since the last drawing
   */
  daysSinceLastDraw: number;
};

export const ARTIST_ID_ALIAS: Record<string, string> = {
  '3PkJr': 'Flaviane',
  '3c4lY': 'Kavis',
  BPTEL: 'Maris',
  '0vuXf': 'Marcio',
  Bm6dr: 'Livia',
  QrfLz: 'Stephanie',
  AlRvI: 'Unknown',
  pK3OY: 'Unknown',
  VF9iG: 'Zenaide',
  WWUvD: 'Fernanda',
  aec7L: 'Anonymous',
  Xsimf: 'Carol',
  fV5ns: 'Diego',
  qQo9N: 'Laura',
  yVAl7: 'Rodrigo',
  O2IQm: 'Drica',
  '24qec': 'Mariana',
  '5J1Al': 'Mateus',
};
