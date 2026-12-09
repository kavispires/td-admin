// Ant Design Resources

// Hooks
import { useBaseUrl } from '@hooks/useBaseUrl';
import { useTDImageCardUrl } from '@hooks/useTDImageCardUrl';
import { Image, type ImageProps } from 'antd';
import clsx from 'clsx';

export type ImageCardProps = {
  /**
   * The id of the image
   */
  cardId: string;
  /**
   * The width of the card (Default: 200px)
   */
  cardWidth?: number;
  /**
   * Optional custom class name
   */
  className?: string;
  /**
   * Enables or disables the preview (default: true)
   */
  preview?: ImageProps['preview'];
  /**
   * The file extension for the image (default: jpg)
   */
  fileExtension?: 'jpg' | 'png' | 'gif';
};

/**
 * Renders an Image Card on tdi
 */
export const ImageCard = ({
  cardId,
  cardWidth = 200,
  className = '',
  preview = true,
  fileExtension = 'jpg',
}: ImageCardProps) => {
  const { getUrl } = useBaseUrl('images');
  const imageURL = useTDImageCardUrl(cardId, 'images', fileExtension);

  return (
    <div className={clsx('image-card', className)}>
      <Image
        fallback={getUrl('back/default.jpg')}
        preview={preview}
        src={imageURL}
        width={cardWidth}
      />
    </div>
  );
};
