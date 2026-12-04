import { useQuery } from '@tanstack/react-query';
import { resourceQueryOptions } from '@utils/resource';
import { useBaseUrl } from './useBaseUrl';

export function useImagesDecks() {
  const { getUrl } = useBaseUrl('resources');
  const query = useQuery<NumberDictionary, Error>({
    ...resourceQueryOptions<NumberDictionary>(getUrl('images-decks.json')),
    select: (data) => {
      if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data) ||
        !Object.values(data).every((count) => typeof count === 'number' && Number.isFinite(count))
      ) {
        throw new Error('Image decks must contain a dictionary of numeric counts.');
      }
      return data;
    },
  });

  return {
    ...query,
    data: query.data ?? {},
  };
}
