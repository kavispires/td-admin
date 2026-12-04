import { ContainerOutlined, FileTextOutlined, PlusSquareOutlined } from '@ant-design/icons';
import { FilterSegments } from '@components/Common';
import { SaveButton } from '@components/Common/SaveButton';
import { TdrResourceExport } from '@components/Common/TdrResourceExport';
import type { UseEscapeRoomResourceReturnType } from '@components/EscapeRoom/hooks/useEscapeRoomResource';
import { SiderContent } from '@components/Layout';
import { useQueryParams } from '@hooks/useQueryParams';
import { sortJsonKeys } from '@utils/json';
import { Divider, Flex } from 'antd';
import { cloneDeep, orderBy } from 'lodash';
import type { EscapeRoomDatabase } from './cards/escape-room-types';

export function EscapeRoomFilters({
  data,
  save,
  isDirty,
  isSaving,
  entriesToUpdate,
  hasNewData,
  isSuccess,
}: UseEscapeRoomResourceReturnType) {
  const { queryParams, addParams } = useQueryParams();
  return (
    <SiderContent>
      <Flex
        gap={12}
        vertical
      >
        <SaveButton
          dirt={JSON.stringify(entriesToUpdate)}
          isDirty={isDirty}
          isSaving={isSaving}
          onSave={save}
        />

        <TdrResourceExport
          data={() => prepareFileForDownload(data)}
          docId="escapeRoom"
          fileName="escape-room.json"
          hasNewData={hasNewData}
          isDirty={isDirty}
          isReady={isSuccess}
          isSaving={isSaving}
        />
      </Flex>

      <Divider />

      <FilterSegments
        label="Display"
        onChange={(mode) => addParams({ display: mode })}
        options={[
          {
            title: 'Sets',
            icon: <ContainerOutlined />,
            value: 'sets',
          },
          {
            title: 'Cards',
            icon: <FileTextOutlined />,
            value: 'cards',
          },
          {
            title: 'Create',
            icon: <PlusSquareOutlined />,
            value: 'create',
          },
        ]}
        value={queryParams.get('display') ?? 'sets'}
      />
    </SiderContent>
  );
}

function prepareFileForDownload(data: EscapeRoomDatabase) {
  const copy = cloneDeep(data);

  copy.missionSets = orderBy(
    copy.missionSets,
    [(item) => ['basic', 'medium', 'complex'].indexOf(item.difficulty), 'title', 'id'],
    ['asc', 'asc', 'asc'],
  );

  return sortJsonKeys(copy, []);
}
