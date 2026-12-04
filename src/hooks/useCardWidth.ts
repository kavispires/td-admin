import { type Ref, useMemo } from 'react';
import { useMeasure } from 'react-use';

/**
 * Get a card width in px based on the window size of given container used with the containerRef
 * @param quantity how many cards should be fitted in the page screen width
 * @param options the options object
 * @param options.gap total value of padding and margin on the left and right of the card
 * @param options.minWidth minimum width of a card
 * @param options.maxWidth maximum width of a card
 * @param options.margin the outer margin of the container that should be removed from the width
 * @returns
 */
export function useCardWidth(
  quantity: number,
  options?: {
    gap?: number;
    minWidth?: number;
    maxWidth?: number;
    margin?: number;
  },
): [number, Ref<HTMLDivElement>] {
  const [ref, { width }] = useMeasure<HTMLDivElement>();
  const { gap = 32, minWidth = 120, maxWidth = 300, margin = 0 } = options ?? {};

  const cardWidth = useMemo(() => {
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new RangeError('Card quantity must be a positive finite integer');
    }
    if (
      ![gap, margin, minWidth, maxWidth].every(Number.isFinite) ||
      gap < 0 ||
      margin < 0 ||
      minWidth <= 0 ||
      maxWidth < minWidth
    ) {
      throw new RangeError(
        'Card widths must be positive finite bounds with minWidth <= maxWidth and nonnegative spacing',
      );
    }
    return Math.min(Math.max(Math.floor((width - margin) / quantity) - gap, minWidth), maxWidth);
  }, [width, quantity, gap, minWidth, maxWidth, margin]);

  return [cardWidth, ref];
}
