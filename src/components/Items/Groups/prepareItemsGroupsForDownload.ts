import type { ItemData, ItemGroupData } from '@types';
import { removeDuplicates, sortItemsIds } from '@utils/array';
import { sortJsonKeys } from '@utils/json';
import { cloneDeep, isEmpty, omitBy } from 'lodash';

/** Sorts group members and derives NSFW flags without mutating editor data. */
export function prepareItemsGroupsForDownload(
  groups: Dictionary<ItemGroupData>,
  items: Dictionary<ItemData>,
) {
  const copy = cloneDeep(groups);
  Object.values(copy).forEach((group) => {
    group.itemsIds = sortItemsIds(removeDuplicates(group.itemsIds));
    const nsfwCount = group.itemsIds.filter((itemId) => {
      if (!items[itemId]) throw new Error(`Item ${itemId} referenced by group ${group.id} was not found.`);
      return items[itemId].nsfw;
    }).length;
    if (nsfwCount > group.itemsIds.length * 0.3) group.nsfw = true;
  });
  return sortJsonKeys(omitBy(copy, (group) => isEmpty(group.itemsIds)));
}
