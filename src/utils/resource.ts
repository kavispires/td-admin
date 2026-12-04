import type { QueryFunctionContext } from '@tanstack/react-query';
import { ALL_RESOURCES_LIST, DUAL_LANGUAGE_RESOURCES, RESOURCES_NAMES } from './resources-list';

const resourceNames: readonly string[] = Object.values(RESOURCES_NAMES);
const publishedNames: readonly string[] = ALL_RESOURCES_LIST;
const dualLanguageNames: readonly string[] = DUAL_LANGUAGE_RESOURCES;

export function isResourceLanguage(language: unknown): language is Language {
  return language === 'en' || language === 'pt';
}

/** Resolves a selection without adding a second suffix to published filenames. */
export function getResourceFilename(resourceName: string, language: string | null): string {
  if (language !== null && !isResourceLanguage(language)) {
    throw new Error('Select a supported resource language (en or pt).');
  }
  if (!resourceNames.includes(resourceName) && !publishedNames.includes(resourceName)) {
    throw new Error(`Unsupported resource: ${resourceName || '(empty)'}.`);
  }
  if (dualLanguageNames.includes(resourceName) || publishedNames.includes(resourceName)) {
    return `${resourceName}.json`;
  }
  if (!language) throw new Error(`Select a language for ${resourceName}.`);
  return `${resourceName}-${language}.json`;
}

export function getResourceSelectionError(resourceNames: string[], language: string | null): Error | null {
  if (resourceNames.length > 3) return new Error('Select at most 3 resources.');
  if (new Set(resourceNames).size !== resourceNames.length) {
    return new Error('Select each resource only once.');
  }
  try {
    if (language !== null && !isResourceLanguage(language)) {
      throw new Error('Select a supported resource language (en or pt).');
    }
    resourceNames.forEach((name) => {
      getResourceFilename(name, language);
    });
    return null;
  } catch (error) {
    return error instanceof Error ? error : new Error('Invalid resource selection.');
  }
}

/** Fetches the raw published JSON; observer-specific transformations belong in select. */
export async function fetchResourceJson<T = unknown>(url: string, signal?: AbortSignal): Promise<T> {
  const resource = url.split(/[?#]/)[0].split('/').at(-1) || 'resource';
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Resource request failed (${response.status} ${response.statusText}): ${resource}`);
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(`Invalid JSON resource: ${resource}`, { cause: error });
  }
}

export function resourceQueryOptions<T = unknown>(url: string) {
  return {
    queryKey: ['resource', url] as const,
    queryFn: ({ signal }: QueryFunctionContext) => fetchResourceJson<T>(url, signal),
  };
}

function isEntry(value: unknown): value is Dictionary<unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Converter rows must be objects, even when a resource's native shape is an array. */
export function getConverterEntries(data: unknown, resourceName: string): Dictionary<unknown>[] {
  if (!Array.isArray(data) && !isEntry(data)) {
    throw new Error(`Resource ${resourceName} must contain an array or dictionary of records.`);
  }
  const entries: unknown[] = Array.isArray(data) ? data : Object.values(data);
  if (!entries.every(isEntry)) {
    throw new Error(`Resource ${resourceName} contains unsupported non-record entries.`);
  }
  return entries;
}
