import { App } from 'antd';
import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { parsePageValue, reconcilePage } from '../utils/pagination';
import { useQueryParams } from './useQueryParams';

type PaginationQueryOptions = {
  /** Namespace for pagination query parameters. */
  prefix: string;
  /** Page used when the URL has none, or filters reset. */
  defaultCurrent: number;
  /** Page size used when the URL has none. */
  defaultPageSize: number;
  /** Number of rows after filtering. */
  total: number;
  /** Whether the result is complete enough to clamp the page. */
  isReady: boolean;
  /** Changing this value after mount resets the page. */
  resetter?: string;
};

/** Reconciles URL state after commit, keeping loading placeholders out of history. */
export function usePaginationQueryParams({
  prefix,
  defaultCurrent,
  defaultPageSize,
  total,
  isReady,
  resetter,
}: PaginationQueryOptions) {
  const { queryParams, addParams } = useQueryParams();
  const { message } = App.useApp();
  const location = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef({ resetter, locationKey: location.key });
  const lastWarning = useRef<string | null>(null);
  const pageKey = `${prefix}page`;
  const sizeKey = `${prefix}pageSize`;
  const fallbackPage = parsePageValue(String(defaultCurrent), 1);
  const fallbackSize = parsePageValue(String(defaultPageSize), 10);
  const rawPage = queryParams.get(pageKey);
  const rawSize = queryParams.get(sizeKey);
  const parsedPage = parsePageValue(rawPage, fallbackPage);
  const pageSize = parsePageValue(rawSize, fallbackSize);
  const restoringHistory = navigationType === 'POP' && previous.current.locationKey !== location.key;
  const resetting = previous.current.resetter !== resetter && !restoringHistory;
  const requestedPage = resetting ? fallbackPage : parsedPage;
  const current = isReady ? reconcilePage(requestedPage, pageSize, total) : requestedPage;
  const invalidPage = rawPage !== null && Number(rawPage) !== parsedPage;
  const invalidSize = rawSize !== null && Number(rawSize) !== pageSize;
  const needsUpdate = invalidPage || invalidSize || resetting || current !== parsedPage;

  useEffect(() => {
    previous.current = { resetter, locationKey: location.key };
    if (!needsUpdate) {
      lastWarning.current = null;
      return;
    }
    if (invalidPage || invalidSize || (!resetting && current !== parsedPage)) {
      const warningKey = `${location.key}:${rawPage}:${rawSize}:${current}:${pageSize}`;
      if (lastWarning.current !== warningKey) {
        lastWarning.current = warningKey;
        void message.warning('Invalid pagination in the URL was adjusted to the available pages.');
      }
    }
    addParams(
      { [pageKey]: String(current), [sizeKey]: String(pageSize) },
      { [pageKey]: String(fallbackPage), [sizeKey]: String(fallbackSize) },
      { replace: true },
    );
  }, [
    addParams,
    current,
    fallbackPage,
    fallbackSize,
    invalidPage,
    invalidSize,
    location.key,
    message,
    needsUpdate,
    pageKey,
    pageSize,
    parsedPage,
    rawPage,
    rawSize,
    resetter,
    resetting,
    sizeKey,
  ]);

  // Ant Design calls onChange for size changes too; wiring both callbacks duplicates navigation.
  const onChange = useCallback(
    (page: number, size = pageSize) => {
      const nextSize = parsePageValue(String(size), fallbackSize);
      const nextPage = nextSize !== pageSize ? fallbackPage : parsePageValue(String(page), fallbackPage);
      addParams(
        {
          [pageKey]: String(isReady ? reconcilePage(nextPage, nextSize, total) : nextPage),
          [sizeKey]: String(nextSize),
        },
        { [pageKey]: String(fallbackPage), [sizeKey]: String(fallbackSize) },
      );
    },
    [addParams, fallbackPage, fallbackSize, isReady, pageKey, pageSize, sizeKey, total],
  );

  return { current, pageSize, onChange };
}
