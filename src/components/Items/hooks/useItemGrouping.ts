import { useItemsAttributeValuesContext } from '@components/Items/context/ItemsAttributeValuesContext';
import { useQueryParams } from '@hooks/useQueryParams';
import { ATTRIBUTE_VALUE } from '@utils/constants';
import { orderBy } from 'lodash';
import { useCallback, useMemo, useState } from 'react';

export function useItemGrouping() {
  const {
    attributesList,
    addAttributesToUpdate,
    getItemAttributeValues,
    availableItemIds,
    addMultipleAttributesToUpdate,
  } = useItemsAttributeValuesContext();
  const { queryParams, addParam } = useQueryParams();

  const attributeKey = queryParams.get('attribute') ?? 'ali';
  const scope = queryParams.get('scope') ?? 'unset';

  const page = queryParams.get('page') ?? '1';
  const pageSize = queryParams.get('pageSize') ?? '12';

  const [previousAttribute, setPreviousAttribute] = useState<string>('ali');
  const [previousScope, setPreviousScope] = useState<string>('unset');

  const [sortBy, setSortBy] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // biome-ignore lint/correctness/useExhaustiveDependencies: No functions as dependencies
  const group = useMemo(() => {
    const itemsAttributes = availableItemIds.map((id) => getItemAttributeValues(id));
    const scopeValue =
      scope === 'unset' ? undefined : ATTRIBUTE_VALUE[scope.toUpperCase() as keyof typeof ATTRIBUTE_VALUE];

    const filteredItemIds = itemsAttributes
      .filter((item) => item.attributes?.[attributeKey] === scopeValue)
      .map((item) => item.id);

    const [sortType, sortValue] = (sortBy ?? '::').split('::');

    return orderBy(
      filteredItemIds,
      [
        (id) => (sortType === 'attribute' ? getItemAttributeValues(id)?.attributes?.[sortValue] : true),
        (id) => (sortType === 'prop' ? Number(id) : true),
        (id) => getItemAttributeValues(id)?.updatedAt,
        (id) => Number(id),
      ],
      [sortOrder, 'asc', 'desc', 'asc'],
    );
  }, [attributeKey, scope, sortBy, sortOrder]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: No functions as dependencies
  const pageIds = useMemo(() => {
    if (previousAttribute !== attributeKey || previousScope !== scope) {
      setPreviousAttribute(attributeKey);
      setPreviousScope(scope);
      addParam('page', '1');
      return group.slice(0, Number(pageSize));
    }

    const start = (Number(page) - 1) * Number(pageSize);
    const end = start + Number(pageSize);

    return group.slice(start, end);
  }, [page, pageSize, group]);

  const attribute = useMemo(
    () => attributesList.find((a) => a.id === attributeKey),
    [attributesList, attributeKey],
  );

  const updateAttributeValue = useCallback(
    (itemId: string, attributeId: string, value: number) => {
      const currentItemAttributeValues = getItemAttributeValues(itemId);

      addAttributesToUpdate(itemId, {
        ...currentItemAttributeValues,
        attributes: {
          ...currentItemAttributeValues.attributes,
          [attributeId]: value,
        },
      });
    },
    [getItemAttributeValues, addAttributesToUpdate],
  );

  const updatePageItemsAsUnrelated = useCallback(() => {
    addMultipleAttributesToUpdate(
      pageIds.map((id) => {
        const prev = getItemAttributeValues(id);
        if (!prev.attributes[attributeKey]) {
          prev.attributes[attributeKey] = ATTRIBUTE_VALUE.UNRELATED;
        }

        return prev;
      }),
    );
  }, [addMultipleAttributesToUpdate, pageIds, getItemAttributeValues, attributeKey]);

  return {
    group,
    stats: {
      total: availableItemIds.length,
      group: group.length,
      percent: Math.round((group.length / availableItemIds.length) * 100),
    },
    pageIds,
    attribute,
    updateAttributeValue,
    updatePageItemsAsUnrelated,
    sorting: {
      sortBy,
      setSortBy,
      sortOrder,
      setSortOrder,
    },
    pagination: {
      total: group.length,
      current: Number(page),
      pageSize: Number(pageSize),
      onChange: useCallback((page: number) => addParam('page', String(page)), [addParam]),
      onShowSizeChange: useCallback(
        (_: number, pageSize: number) => addParam('pageSize', String(pageSize)),
        [addParam],
      ),
      pageSizeOptions: [12, 24, 48, 96],
    },
  };
}
