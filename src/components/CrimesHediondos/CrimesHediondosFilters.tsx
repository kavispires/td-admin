import { EnvironmentOutlined, SkinOutlined, TagOutlined } from '@ant-design/icons';
import { FilterSegments, FilterSwitch } from '@components/Common';
import { SaveButton } from '@components/Common/SaveButton';
import { TdrResourceExport } from '@components/Common/TdrResourceExport';
import { SiderContent } from '@components/Layout';
import { useQueryParams } from '@hooks/useQueryParams';
import type { CrimeSceneTileData, CrimesHediondosCardData } from '@types';
import { sortJsonKeys } from '@utils/json';
import { Divider, Flex } from 'antd';
import { cloneDeep } from 'lodash';
import type { CrimesHediondosContentProps } from './CrimesHediondosContent';

export function CrimesHediondosFilters({
  weaponsQuery,
  evidenceQuery,
  scenesQuery,
  locationsQuery,
  victimsQuery,
}: CrimesHediondosContentProps) {
  const { queryParams, addParam, addParams, is } = useQueryParams();

  return (
    <SiderContent>
      <Flex
        gap={12}
        vertical
      >
        <Flex gap={6}>
          <Flex
            gap={6}
            vertical
          >
            <span>Weapons</span>
            <SaveButton
              dirt={JSON.stringify(weaponsQuery.entriesToUpdate)}
              isDirty={weaponsQuery.isDirty}
              isSaving={weaponsQuery.isSaving}
              onSave={weaponsQuery.save}
              size="middle"
            />

            <TdrResourceExport
              data={() => prepareFileForDownload(weaponsQuery.data)}
              docId="crimeWeapons"
              fileName="crime-weapons.json"
              hasNewData={weaponsQuery.hasFirestoreData}
              isDirty={weaponsQuery.isDirty}
              isReady={weaponsQuery.isSuccess}
              isSaving={weaponsQuery.isSaving}
            >
              JSON
            </TdrResourceExport>
          </Flex>

          <Flex
            gap={6}
            vertical
          >
            <span>Evidence</span>
            <SaveButton
              dirt={JSON.stringify(evidenceQuery.entriesToUpdate)}
              isDirty={evidenceQuery.isDirty}
              isSaving={evidenceQuery.isSaving}
              onSave={evidenceQuery.save}
              size="middle"
            />

            <TdrResourceExport
              data={() => prepareFileForDownload(evidenceQuery.data)}
              docId="crimeEvidence"
              fileName="crime-evidence.json"
              hasNewData={evidenceQuery.hasFirestoreData}
              isDirty={evidenceQuery.isDirty}
              isReady={evidenceQuery.isSuccess}
              isSaving={evidenceQuery.isSaving}
            >
              JSON
            </TdrResourceExport>
          </Flex>
        </Flex>

        <Flex gap={6}>
          <Flex
            gap={6}
            vertical
          >
            <span>Locations</span>
            <SaveButton
              dirt={JSON.stringify(locationsQuery.entriesToUpdate)}
              isDirty={locationsQuery.isDirty}
              isSaving={locationsQuery.isSaving}
              onSave={locationsQuery.save}
              size="middle"
            />
            <TdrResourceExport
              data={() => prepareFileForDownload(locationsQuery.data)}
              docId="crimeLocations"
              fileName="crime-locations.json"
              hasNewData={locationsQuery.hasFirestoreData}
              isDirty={locationsQuery.isDirty}
              isReady={locationsQuery.isSuccess}
              isSaving={locationsQuery.isSaving}
            >
              JSON
            </TdrResourceExport>
          </Flex>

          <Flex
            gap={6}
            vertical
          >
            <span>Victims</span>
            <SaveButton
              dirt={JSON.stringify(victimsQuery.entriesToUpdate)}
              isDirty={victimsQuery.isDirty}
              isSaving={victimsQuery.isSaving}
              onSave={victimsQuery.save}
              size="middle"
            />
            <TdrResourceExport
              data={() => prepareFileForDownload(victimsQuery.data)}
              docId="crimeVictims"
              fileName="crime-victims.json"
              hasNewData={victimsQuery.hasFirestoreData}
              isDirty={victimsQuery.isDirty}
              isReady={victimsQuery.isSuccess}
              isSaving={victimsQuery.isSaving}
            >
              JSON
            </TdrResourceExport>
          </Flex>
        </Flex>

        <span>Scenes</span>
        <SaveButton
          dirt={JSON.stringify(scenesQuery.entriesToUpdate)}
          isDirty={scenesQuery.isDirty}
          isSaving={scenesQuery.isSaving}
          onSave={scenesQuery.save}
        />

        <TdrResourceExport
          data={() => prepareScenesFileForDownload(scenesQuery.data)}
          docId="crimeScenes"
          fileName="crime-scenes.json"
          hasNewData={scenesQuery.hasFirestoreData}
          isDirty={scenesQuery.isDirty}
          isReady={scenesQuery.isSuccess}
          isSaving={scenesQuery.isSaving}
        />
      </Flex>
      <Divider />

      <FilterSegments
        label="Display"
        onChange={(mode) => addParams({ display: mode, page: 1 }, { page: 1 })}
        options={[
          {
            title: 'Cards',
            icon: <SkinOutlined />,
            value: 'cards',
          },
          {
            title: 'Tags',
            icon: <TagOutlined />,
            value: 'tags',
          },
          {
            title: 'Scenes',
            icon: <EnvironmentOutlined />,
            value: 'scenes',
          },
        ]}
        value={queryParams.get('display') ?? 'listing'}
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

function prepareFileForDownload(cards: Dictionary<CrimesHediondosCardData>) {
  console.log('Preparing file for download...');
  const copy = cloneDeep(cards);
  Object.values(copy).forEach((card) => {
    if (!card.likelihood) {
      card.likelihood = {};
    }
  });

  return sortJsonKeys(copy);
}

function prepareScenesFileForDownload(scenes: Dictionary<CrimeSceneTileData>) {
  console.log('Preparing scenes file for download...');
  const copy = cloneDeep(scenes);
  // Object.values(copy).forEach((scene) => {

  // });

  return sortJsonKeys(copy);
}
