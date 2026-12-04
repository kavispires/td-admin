import { useQuery } from '@tanstack/react-query';
import { getResourceFilename, isResourceLanguage, resourceQueryOptions } from '@utils/resource';
import { useBaseUrl } from './useBaseUrl';
import { useQueryParams } from './useQueryParams';

export function useResourceState<T = unknown>(availableResources: AvailableResources) {
  const { queryParams } = useQueryParams();
  const { getUrl } = useBaseUrl('resources');
  const resourceName = queryParams.get('resourceName') ?? '';
  const selectedLanguage = queryParams.get('language');
  let selectionError: Error | null = null;
  let filename = '';

  if (resourceName) {
    try {
      if (!availableResources.includes(resourceName)) {
        throw new Error(`Unsupported resource: ${resourceName}.`);
      }
      filename = getResourceFilename(resourceName, selectedLanguage);
    } catch (error) {
      selectionError = error instanceof Error ? error : new Error('Invalid resource selection.');
    }
  }

  const enabled = !!filename && !selectionError;
  const query = useQuery({
    ...resourceQueryOptions<T>(getUrl(filename)),
    enabled,
  });

  return {
    resourceName,
    language: isResourceLanguage(selectedLanguage) ? selectedLanguage : null,
    response: enabled ? query.data : undefined,
    isLoading: query.isLoading,
    enabled,
    error: selectionError ?? query.error,
    hasResponseData: enabled && query.isSuccess,
  };
}
