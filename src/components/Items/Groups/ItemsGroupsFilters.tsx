import { ClusterOutlined, TableOutlined } from '@ant-design/icons';
import { FilterSegments, FilterSwitch } from '@components/Common';
import { SaveButton } from '@components/Common/SaveButton';
import { TdrResourceExport } from '@components/Common/TdrResourceExport';
import { SiderContent } from '@components/Layout';
import { useQueryParams } from '@hooks/useQueryParams';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { useTDResource } from '@hooks/useTDResource';
import type { ItemData, ItemGroupData } from '@types';
import { Divider, Flex } from 'antd';
import { cloneDeep, isEmpty, omitBy } from 'lodash';
import { AddNewGroupFlow } from './AddNewGroupFlow';
import { prepareItemsGroupsForDownload } from './prepareItemsGroupsForDownload';

export function ItemsGroupsFilters({
  data,
  save,
  isDirty,
  isSaving,
  entriesToUpdate,
  addEntryToUpdate,
  hasFirestoreData,
  isSuccess,
}: UseResourceFirestoreDataReturnType<ItemGroupData>) {
  const { queryParams, addParam, addParams, is } = useQueryParams();
  const tdrItemsQuery = useTDResource<ItemData>('items');

  return (
    <SiderContent>
      <Flex
        gap={12}
        vertical
      >
        <SaveButton
          dirt={JSON.stringify(prepareObjectToSave(entriesToUpdate))}
          isDirty={isDirty}
          isSaving={isSaving}
          onSave={save}
        />

        <TdrResourceExport
          data={() => prepareItemsGroupsForDownload(data, tdrItemsQuery.data)}
          docId="itemsGroups"
          fileName="items-groups.json"
          hasNewData={hasFirestoreData}
          isDirty={isDirty}
          isReady={isSuccess && tdrItemsQuery.isSuccess && !isEmpty(tdrItemsQuery.data)}
          isSaving={isSaving}
        />
      </Flex>
      <Divider />

      <FilterSegments
        label="Display"
        onChange={(mode) => addParams({ display: mode, page: 1 }, { page: 1 })}
        options={[
          {
            title: 'By Groups',
            icon: <ClusterOutlined />,
            value: 'group',
          },
          {
            title: 'By Items',
            icon: <TableOutlined />,
            value: 'item',
          },
        ]}
        value={queryParams.get('display') ?? 'group'}
      />

      <AddNewGroupFlow
        addEntryToUpdate={addEntryToUpdate}
        data={data}
      />

      {is('display', 'item') && (
        <FilterSwitch
          label="No Groups Only"
          onChange={(mode) => addParam('emptyOnly', mode, false)}
          value={is('emptyOnly')}
        />
      )}
    </SiderContent>
  );
}

function prepareObjectToSave(groups: Dictionary<ItemGroupData>) {
  return omitBy(cloneDeep(groups), (group) => isEmpty(group.itemsIds));
}
