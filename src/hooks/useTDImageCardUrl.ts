import { useBaseUrl } from './useBaseUrl';

/**
 * Builds a card image URL, routing TD decks separately from other card images.
 *
 * @param cardId - Hyphen-separated card identifier.
 * @param source - Image library, defaulting to images. Classic overrides deck routing.
 * @param fileExtension - Image extension, defaulting to jpg.
 * @returns The complete card image URL.
 * @throws If the selected library's URL configuration is missing.
 */
export function useTDImageCardUrl(
  cardId: string,
  source: 'images' | 'classic' = 'images',
  fileExtension: 'jpg' | 'png' | 'gif' = 'jpg',
): string {
  const imagePath = cardId.replace(/-/g, '/');
  const library = source === 'classic' ? 'classic' : imagePath.startsWith('td') ? 'images-decks' : 'images';
  const { getUrl } = useBaseUrl(library);

  return getUrl(`${imagePath}.${fileExtension}`);
}
