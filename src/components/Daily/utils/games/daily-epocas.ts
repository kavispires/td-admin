import { useParsedHistory } from '@components/Daily/hooks/useParsedHistory';
import { useTDResource } from '@hooks/useTDResource';
import { useQuery } from '@tanstack/react-query';
import type { DailyHistoryYearEventsData } from '@types';
import { shuffle } from 'lodash';
import { DAILY_GAMES_KEYS } from '../constants';
import type { DailyHistory, ParsedDailyHistoryEntry, UseDailyGeneratorResponse } from '../types';
import { getDayOfTheWeek, getNextDay } from '../utils';

const SET_ID = 'history-year-events-pt';
const MIN_YEAR_GAP = 5;
const MAX_PER_CATEGORY = 2;

/**
 * A single historical event in an Épocas challenge: an undated sentence
 * paired with its secret year.
 */
export type DailyEpocasEvent = {
  /**
   * The event's real year. Negative values represent BC/BCE years.
   */
  year: number;
  /**
   * The event's description, shown to the player without its year.
   */
  event: string;
  /**
   * Portuguese label for the event's theme (e.g. "ciência"), shown for
   * flavor only; absent when the backend doesn't provide one.
   */
  category: string;
  /**
   * The event's headline, a simplified title for the event
   */
  headline: string;
};

/** A daily Épocas challenge payload. */
export type DailyEpocasEntry = {
  /** Date-based challenge ID. */
  id: string;
  /** Sequential challenge number shown to the player. */
  number: number;
  /** Challenge discriminator. */
  type: 'epocas';
  /** Identifier of the source events dataset. */
  setId: string;
  /** Events in a shuffled, non-chronological starting order. */
  events: DailyEpocasEvent[];
};

export function useDailyEpocasGames(
  enabled: boolean,
  queryLanguage: Language,
  batchSize: number,
  dailyHistory: DailyHistory,
): UseDailyGeneratorResponse<DailyEpocasEntry> {
  const [history] = useParsedHistory(DAILY_GAMES_KEYS.EPOCAS, dailyHistory);
  const latestDate =
    dailyHistory.epocas?.latestDate ?? dailyHistory['arte-ruim']?.latestDate ?? history.latestDate;
  const resource = useTDResource<DailyHistoryYearEventsData>(SET_ID, { enabled });
  const generation = useQuery({
    queryKey: [
      'generate-daily',
      'epocas',
      queryLanguage,
      batchSize,
      latestDate,
      history.latestNumber,
      resource.dataUpdatedAt,
    ],
    queryFn: () => buildDailyEpocasGames(batchSize, { ...history, latestDate }, resource.data),
    enabled: enabled && resource.isSuccess,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const error = resource.error ?? generation.error;
  const errors = error ? [error.message] : (generation.data?.errors ?? []);

  return {
    entries: generation.data?.entries ?? {},
    isLoading: resource.isLoading || generation.isLoading,
    isGenerating: generation.isFetching,
    isError: errors.length > 0,
    errors,
    isSuccess: generation.isSuccess && errors.length === 0,
    historyUpdate: generation.data?.historyUpdate ?? {
      latestDate,
      latestNumber: history.latestNumber,
      used: [],
      updateType: 'add',
    },
  };
}

export function buildDailyEpocasGames(
  batchSize: number,
  history: ParsedDailyHistoryEntry,
  dataset: Dictionary<DailyHistoryYearEventsData>,
) {
  const entries: Dictionary<DailyEpocasEntry> = {};
  const errors: string[] = [];
  const years = Object.values(dataset).filter(({ events }) => events.length > 0);
  let { latestDate, latestNumber } = history;

  for (let i = 0; i < batchSize; i++) {
    const id = getNextDay(latestDate);
    const weekday = getDayOfTheWeek(id);
    const count = weekday === 3 || weekday === 4 ? 5 : 4;
    const events = selectEvents(shuffle(years), count);

    if (!events) {
      errors.push(
        `Could not select ${count} events for ${id} with the required year gaps and category limits.`,
      );
      break;
    }

    const orderedEvents = shuffle(events);
    const ascending = orderedEvents.every(
      ({ year }, index) => index === 0 || orderedEvents[index - 1].year < year,
    );
    const descending = orderedEvents.every(
      ({ year }, index) => index === 0 || orderedEvents[index - 1].year > year,
    );
    if (ascending || descending) {
      [orderedEvents[0], orderedEvents[1]] = [orderedEvents[1], orderedEvents[0]];
    }

    latestDate = id;
    latestNumber++;
    entries[id] = { id, number: latestNumber, type: 'epocas', setId: SET_ID, events: orderedEvents };
  }

  return {
    entries,
    errors,
    historyUpdate: { latestDate, latestNumber, used: [], updateType: 'add' as const },
  };
}

type Category = DailyHistoryYearEventsData['events'][number]['category'];

/** Backtrack across years and their shuffled events when a choice would block a complete puzzle. */
function selectEvents(years: DailyHistoryYearEventsData[], count: number): DailyEpocasEvent[] | undefined {
  const selected: DailyEpocasEvent[] = [];
  const categoryCounts = new Map<Category, number>();

  function search(candidates: DailyHistoryYearEventsData[]): boolean {
    const remaining = count - selected.length;
    if (remaining === 0) return true;
    if (candidates.length < remaining) return false;

    // Bound the remaining capacity independently of spacing and event choices.
    const categoryYears = new Map<Category, number>();
    for (const { events } of candidates) {
      for (const category of new Set(events.map((event) => event.category))) {
        categoryYears.set(category, (categoryYears.get(category) ?? 0) + 1);
      }
    }
    let capacity = 0;
    for (const [category, available] of categoryYears) {
      capacity += Math.min(available, MAX_PER_CATEGORY - (categoryCounts.get(category) ?? 0));
    }
    if (capacity < remaining) return false;

    for (let i = 0; i <= candidates.length - remaining; i++) {
      const { year, events } = candidates[i];
      const next = candidates
        .slice(i + 1)
        .filter((candidate) => Math.abs(candidate.year - year) >= MIN_YEAR_GAP);
      const triedCategories = new Set<Category>();
      for (const { text, category, headline } of shuffle(events)) {
        const used = categoryCounts.get(category) ?? 0;
        if (used >= MAX_PER_CATEGORY || triedCategories.has(category)) continue;
        triedCategories.add(category);
        selected.push({ year, event: text, category, headline });
        categoryCounts.set(category, used + 1);
        if (search(next)) return true;
        selected.pop();
        categoryCounts.set(category, used);
      }
    }
    return false;
  }

  return search(years) ? selected : undefined;
}
