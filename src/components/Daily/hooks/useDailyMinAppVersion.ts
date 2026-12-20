import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_MIN_APP_VERSION, MIN_APP_VERSION_STORAGE_KEY } from '../utils/constants';
import { compareAppVersions, getMinAppVersionError, normalizeMinAppVersion } from '../utils/minAppVersion';

/**
 * Keeps a possibly invalid input draft separate from the version used in bundles.
 * The minimum comes from saved history, not the current draft or browser cache.
 */
export type MinAppVersionState = {
  /** Editable draft, including incomplete input. */
  value: string;
  /** Last accepted version included in generated documents. */
  version: string;
  /** Latest version from the saved batch. */
  minimum?: string;
  /** Whether the user has edited the input since opening Population. */
  isEdited?: boolean;
  /** Read/write failures or malformed local preferences to surface in the UI. */
  storageWarning?: string;
};

/** Reads the saved preference without persisting a provisional fallback. */
export function readMinAppVersionState(): MinAppVersionState {
  let version: string | undefined;
  let storageWarning: string | undefined;
  try {
    const stored = localStorage.getItem(MIN_APP_VERSION_STORAGE_KEY);
    version = normalizeMinAppVersion(stored);
    if (stored !== null && !version) {
      storageWarning = 'The saved local app version is invalid and has been ignored.';
    }
  } catch {
    storageWarning = 'Could not read the minimum app version from localStorage.';
  }
  return {
    value: version ?? DEFAULT_MIN_APP_VERSION,
    version: version ?? DEFAULT_MIN_APP_VERSION,
    storageWarning,
  };
}

/** Accepts versions at or above the saved minimum, retaining invalid drafts for feedback. */
export function changeMinAppVersion(state: MinAppVersionState, value: string): MinAppVersionState {
  const version = normalizeMinAppVersion(value);
  if (!version || getMinAppVersionError(value, state.minimum)) {
    return { ...state, value, isEdited: true };
  }
  return { ...state, value: version, version, isEdited: true };
}

/**
 * Uses saved history as the validation floor and the initial value.
 * If the user has already started typing, preserve their draft.
 */
export function reconcileMinAppVersion(
  state: MinAppVersionState,
  historyVersion?: string,
): MinAppVersionState {
  if (!historyVersion || historyVersion === state.minimum) {
    return state;
  }

  const version =
    state.isEdited && compareAppVersions(state.version, historyVersion) >= 0 ? state.version : historyVersion;
  return { ...state, value: state.isEdited ? state.value : version, version, minimum: historyVersion };
}

/** Caches a saved version, returning a visible warning instead of hiding I/O failures. */
export function persistMinAppVersion(version: string): string | undefined {
  try {
    localStorage.setItem(MIN_APP_VERSION_STORAGE_KEY, version);
    return undefined;
  } catch {
    return 'Could not save the minimum app version to localStorage.';
  }
}

/**
 * Owns Population's draft and validates it against the last saved version.
 * History is supplied by the existing generator query rather than a new query.
 */
export function useDailyMinAppVersion() {
  const [state, setState] = useState(readMinAppVersionState);

  useEffect(() => {
    if (state.minimum) {
      const storageWarning = persistMinAppVersion(state.minimum);
      setState((previous) =>
        previous.storageWarning === storageWarning ? previous : { ...previous, storageWarning },
      );
    }
  }, [state.minimum]);

  const onChange = useCallback((value: string) => {
    setState((previous) => changeMinAppVersion(previous, value));
  }, []);

  const reconcileHistory = useCallback((version?: string) => {
    setState((previous) => reconcileMinAppVersion(previous, version));
  }, []);

  return {
    value: state.value,
    minAppVersion: state.version,
    error: getMinAppVersionError(state.value, state.minimum),
    storageWarning: state.storageWarning,
    onChange,
    reconcileHistory,
  };
}
