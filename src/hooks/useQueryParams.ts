import { useCallback, useEffect, useRef } from 'react';
import { type NavigateOptions, useSearchParams } from 'react-router-dom';

/**
 * Use addParams for same-action multi-field changes: React Router does not queue
 * repeated search-parameter setters like React state updates.
 */
export function useQueryParams(defaultParams: Dictionary<string | number> = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDefaults = useRef(defaultParams);
  const defaultsInstalled = useRef(false);

  const addParams = useCallback(
    (params: Dictionary<unknown>, defaultValues: Dictionary<unknown> = {}, options?: NavigateOptions) => {
      const nextParams = new URLSearchParams(searchParams);
      Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === '' || value === defaultValues[key]) {
          nextParams.delete(key);
        } else {
          nextParams.set(key, String(value));
        }
      });
      if (nextParams.toString() !== searchParams.toString()) {
        setSearchParams(nextParams, options);
      }
    },
    [searchParams, setSearchParams],
  );

  const addParam = useCallback(
    (key: string, value: unknown, defaultValue?: unknown, options?: NavigateOptions) =>
      addParams({ [key]: value }, { [key]: defaultValue }, options),
    [addParams],
  );

  const removeParam = useCallback((key: string) => addParam(key, undefined), [addParam]);

  const is = useCallback(
    (key: string, value = 'true') => searchParams.get(key) === String(value),
    [searchParams],
  );

  useEffect(() => {
    if (defaultsInstalled.current) return;
    defaultsInstalled.current = true;
    const missingDefaults = Object.fromEntries(
      Object.entries(initialDefaults.current).filter(([key]) => !searchParams.has(key)),
    );
    addParams(missingDefaults, {}, { replace: true });
  }, [addParams, searchParams]);

  return {
    addParam,
    addParams,
    removeParam,
    queryParams: searchParams,
    is,
  };
}
