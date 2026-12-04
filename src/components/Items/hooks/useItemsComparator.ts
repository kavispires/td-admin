import { useItemsAttributeValuesContext } from '@components/Items/context/ItemsAttributeValuesContext';
import { filterMessage, getItemAttributePriorityResponse } from '@components/Items/utils';
import { useQueryParams } from '@hooks/useQueryParams';
import type { ItemAttributesValuesData, ItemData } from '@types';
import { keyBy, orderBy } from 'lodash';
import { useMemo } from 'react';

export type ItemMessageObject = {
  item: ItemData;
  itemAttributesValues: ItemAttributesValuesData;
  message: string[];
  fullMessage: string[];
};

export function useItemsComparator() {
  const { attributes, getItemAttributeValues, availableItemIds, getItem, isLoading } =
    useItemsAttributeValuesContext();
  const { is } = useQueryParams();
  const showComplete = is('showComplete');
  const showUnclear = is('showUnclear');
  const showUnrelated = is('showUnrelated');

  const { itemMessages, itemMessagesDict, grouping } = useMemo(() => {
    if (isLoading) {
      const itemMessages: ItemMessageObject[] = [];
      return {
        itemMessages,
        itemMessagesDict: {},
        grouping: {},
      };
    }

    const itemMessages = orderBy(
      availableItemIds
        .map((id) => {
          const itemAttributesValues = getItemAttributeValues(id);
          const itemMessage = getItemAttributePriorityResponse(itemAttributesValues, attributes);
          return {
            item: getItem(id),
            itemAttributesValues,
            message: filterMessage(itemMessage, showUnclear, showUnrelated),
            fullMessage: itemMessage,
          };
        })
        .filter(({ itemAttributesValues }) => (showComplete ? itemAttributesValues.complete : true)),
      ['message'],
      ['asc'],
    );

    const grouping = itemMessages.reduce((acc: Dictionary<string[]>, { message, item: { id } }) => {
      const key = message.join(' ');

      if (acc[key] === undefined) {
        acc[key] = [];
      }
      acc[key].push(id);

      return acc;
    }, {});

    const moreThanOne = Object.values(grouping).filter((ids) => ids.length > 1);
    if (moreThanOne.length > 0) {
      console.log('More than one', moreThanOne);
    }

    return {
      itemMessages,
      itemMessagesDict: keyBy(itemMessages, 'item.id'),
      grouping,
    };
  }, [
    attributes,
    availableItemIds,
    getItemAttributeValues,
    getItem,
    isLoading,
    showComplete,
    showUnclear,
    showUnrelated,
  ]);

  return {
    itemMessages,
    itemMessagesDict,
    grouping,
  };
}
