import { useBaseUrl } from '@hooks/useBaseUrl';
import { type UseQueryResult, useQuery } from '@tanstack/react-query';
import { resourceQueryOptions } from '@utils/resource';
import { isEmpty } from 'lodash';

export function useLoadWordLibrary(
  wordLength: number,
  language: Language,
  enabled = true,
  selected?: boolean,
): Omit<UseQueryResult<string[], Error>, 'data'> & {
  data: string[];
  hasResponseData: boolean;
} {
  const { getUrl } = useBaseUrl('resources');

  const resourceName = selected
    ? `words-${wordLength}-letters-selected-${language}`
    : `words-${wordLength}-letters-${language}`;
  const query = useQuery<string[], Error>({
    ...resourceQueryOptions<string[]>(getUrl(`${resourceName}.json`)),
    select: (data) => {
      if (!Array.isArray(data) || !data.every((word) => typeof word === 'string')) {
        throw new Error(`Word library ${resourceName} must contain an array of strings.`);
      }
      return data;
    },
    enabled: enabled && !!wordLength && !!language,
  });
  const hasResponseData = !isEmpty(query.data);

  return {
    ...query,
    data: query.data ?? [],
    hasResponseData,
  };
}
