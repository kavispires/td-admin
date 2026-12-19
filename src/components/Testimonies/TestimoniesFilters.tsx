import { ContactsOutlined, RobotOutlined, TableOutlined } from '@ant-design/icons';
import { FilterSegments } from '@components/Common';
import { DownloadButton } from '@components/Common/DownloadButton';
import { FirestoreConsoleLink } from '@components/Common/FirestoreConsoleLink';
import { SaveButton } from '@components/Common/SaveButton';
import { TdrResourceExport } from '@components/Common/TdrResourceExport';
import { SiderContent } from '@components/Layout';
import { SuspectsStyleVariantSelector } from '@components/Suspects/SuspectsStyleVariantSelector';
import type { useTestimoniesResource } from '@components/Testimonies/hooks/useTestimoniesResource';
import { getDocQueryFunction } from '@hooks/useGetFirestoreDoc';
import { useQueryParams } from '@hooks/useQueryParams';
import { Checkbox, Flex, Input, Space, Tooltip } from 'antd';
import { useMemo, useState } from 'react';
import { prepareTestimoniesForDownload } from './prepareTestimoniesForDownload';
import { TestimonyDrawer } from './TestimonyDrawer';
import { countAnswersAbsoluteTotal, filterTestimonySuspects } from './utils';

export type TestimoniesFiltersProps = ReturnType<typeof useTestimoniesResource>;

export function TestimoniesFilters({
  suspects,
  questions,
  data,
  hasNewData,
  isDirty,
  save,
  isSaving,
  entriesToUpdate,
  addEntryToUpdate,
  isSuccess,
}: TestimoniesFiltersProps) {
  const { queryParams, addParams } = useQueryParams();
  const [wipeIds, setWipeIds] = useState<string[]>([]);
  const [wipeConfirmed, setWipeConfirmed] = useState(false);

  // Filter to include only eligible decks in testimonies
  const filteredSuspects = useMemo(() => filterTestimonySuspects(suspects), [suspects]);

  const counts = useMemo(() => {
    let absoluteTotal = 0;
    const suspectCounts: Record<string, number> = {};
    Object.values(data).forEach((suspectEntry) => {
      Object.keys(suspectEntry).forEach((suspectId) => {
        if (!filteredSuspects[suspectId]) return;

        if (suspectEntry[suspectId]) {
          if (!suspectCounts[suspectId]) {
            suspectCounts[suspectId] = 0;
          }
          const count = countAnswersAbsoluteTotal(suspectEntry[suspectId]);
          if (count >= 5) {
            suspectCounts[suspectId] += 1;
          }
          if (count >= 3) {
            absoluteTotal += 1;
          }
        }
      });
    });

    return {
      absoluteTotal,
      queriedTestimoniesCount: Object.keys(data).length,
      suspectsCount: Object.keys(filteredSuspects).length,
      reliableSuspectsCount: Object.values(suspectCounts).filter((count) => count >= 30).length,
    };
  }, [data, filteredSuspects]);

  const total = counts.queriedTestimoniesCount * counts.suspectsCount;

  const handleWipeIdsChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const ids = event.target.value.split(',').map((id) => id.trim());
    setWipeIds(ids);
    setWipeConfirmed(false);
  };

  return (
    <>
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
            data={async () =>
              prepareTestimoniesForDownload(
                data,
                (await getDocQueryFunction<Dictionary<string>>('data', 'testimonies')()) ?? {},
                wipeIds,
              )
            }
            docId="testimonies"
            fileName="testimony-answers.json"
            hasNewData={hasNewData}
            isDirty={isDirty}
            isReady={isSuccess}
            isSaving={isSaving}
          >
            Download
          </TdrResourceExport>

          <Flex gap={4}>
            <Input
              onChange={handleWipeIdsChange}
              placeholder="Enter IDs to wipe"
              value={wipeIds.join(', ')}
            />
            <Checkbox
              checked={wipeConfirmed}
              disabled={wipeIds.length === 0}
              onChange={(e) => setWipeConfirmed(e.target.checked)}
            />
          </Flex>

          <FirestoreConsoleLink
            label="FS Data"
            path="data/testimonies"
          />
        </Flex>
      </SiderContent>
      <SiderContent>
        <FilterSegments
          label="Display"
          onChange={(mode) => addParams({ display: mode, page: 1 }, { page: 1 })}
          options={[
            {
              title: 'Questions',
              icon: <TableOutlined />,
              value: 'questions',
            },
            {
              title: 'Suspects',
              icon: <ContactsOutlined />,
              value: 'suspects',
            },
            {
              title: 'Simulator',
              icon: <RobotOutlined />,
              value: 'simulator',
            },
          ]}
          value={queryParams.get('display') ?? 'questions'}
        />

        <SuspectsStyleVariantSelector />
      </SiderContent>

      <SiderContent>
        <div style={{ fontSize: '0.85em' }}>
          <strong>Legend</strong>
          <ul>
            <li>Reliability: At least 5 votes</li>
            <li>Large Bars: There's enough data (at least 3)</li>
            <li>Small blue bar: in progress negative</li>
          </ul>
        </div>
      </SiderContent>
      <SiderContent>
        <div style={{ fontSize: '0.85em' }}>
          <strong>Counts</strong>
          <ul>
            <li>Testimonies: {counts.queriedTestimoniesCount}</li>
            <li>Suspects: {counts.suspectsCount}</li>
            <li>
              <Tooltip title="A reliable suspect is one that has at least 5 complete testimonies.">
                Reliable suspects: {counts.reliableSuspectsCount}
              </Tooltip>
            </li>
            <li>Complete: {counts.absoluteTotal}</li>
            <li>Total: {total}</li>
            <li>Percentage: {((counts.absoluteTotal / total) * 100).toFixed(1)}%</li>
          </ul>
        </div>

        <TestimonyDrawer
          addEntryToUpdate={addEntryToUpdate}
          answers={data}
          questions={questions}
          suspects={filteredSuspects}
        />

        <DownloadButton
          block
          data={questions}
          fileName="testimony-questions-pt.json"
          hasNewData={hasNewData}
        >
          Questions (PT)
        </DownloadButton>
      </SiderContent>
    </>
  );
}
