import type { ItemData, ItemGroupData } from '@types';
import { describe, expect, it } from 'vitest';
import { prepareItemsGroupsForDownload } from './prepareItemsGroupsForDownload';

const group: ItemGroupData = {
  id: 'group',
  name: { en: 'Group', pt: 'Grupo' },
  keywords: '',
  itemsIds: ['2', '1', '2'],
};
const items: Dictionary<ItemData> = {
  1: { id: '1', name: { en: 'One', pt: 'Um' }, nsfw: true },
  2: { id: '2', name: { en: 'Two', pt: 'Dois' } },
};

describe('prepareItemsGroupsForDownload', () => {
  it('deduplicates and sorts members, derives NSFW, and removes empty groups without mutating input', () => {
    const groups = { group, empty: { ...group, id: 'empty', itemsIds: [] } };
    const original = structuredClone(groups);
    expect(prepareItemsGroupsForDownload(groups, items)).toEqual({
      group: { ...group, itemsIds: ['1', '2'], nsfw: true },
    });
    expect(groups).toEqual(original);
  });

  it('preserves existing flags below the threshold and rejects missing item references', () => {
    const flagged = { ...group, itemsIds: ['2'], nsfw: true };
    expect(prepareItemsGroupsForDownload({ flagged }, items)).toEqual({ flagged });
    expect(() => prepareItemsGroupsForDownload({ group }, {})).toThrow('Item 1');
  });
});
