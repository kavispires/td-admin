import {
  AppstoreOutlined,
  BarsOutlined,
  CodeOutlined,
  ColumnHeightOutlined,
  ColumnWidthOutlined,
  CopyOutlined,
  EditFilled,
  FileExclamationOutlined,
  FileTextOutlined,
  GitlabFilled,
  InteractionFilled,
  ManOutlined,
  MessageFilled,
  WomanOutlined,
} from '@ant-design/icons';
import { TransparentButton } from '@components/Common';
import { useCardWidth } from '@hooks/useCardWidth';
import { useCopyToClipboardFunction } from '@hooks/useCopyToClipboardFunction';
import { useQueryParams } from '@hooks/useQueryParams';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { parsePageValue } from '@utils/pagination';
import { stringRemoveAccents } from '@utils/string';
import { wait } from '@utils/time';
import {
  App,
  Button,
  Collapse,
  Empty,
  Flex,
  Image,
  Segmented,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  theme,
} from 'antd';
import type { TableProps } from 'antd/lib';
import clsx from 'clsx';
import { orderBy } from 'lodash';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import { ActiveExtendedTagSwitch, ExtendedTagsFilterBar } from './ExtendedTagsFilterBar';
import { ActiveFeatureSwitch, FeaturesFilterBar } from './FeaturesFilterBar';
import { FEATURES_BY_GROUP } from './options';
import { prepareSuspectsForClipboard } from './prepareSuspectsForClipboard';
import { SuspectLabelTransformEditorModal } from './SuspectCard';
import {
  SuspectCopyMessageButton,
  SuspectCopyMessageEditor,
  useSuspectCopyMessage,
} from './SuspectCopyMessage';
import { SuspectDrawer } from './SuspectDrawer';
import { SuspectImageCard } from './SuspectImageCard';
import {
  SuspectsDisplaySettings,
  useSuspectsCopyOnlyFields,
  useSuspectsDisplayFields,
} from './SuspectsDisplaySettings';
import {
  applySuspectFilters,
  parseSuspectFilters,
  type SuspectFilters,
  SuspectsListingFilters,
} from './SuspectsListingFilters';
import { useInferFieldsFromTestimonies } from './useInferFieldsFromTestimonies';

type SuspectsListingProps = {
  /** Core suspect data and its existing editing actions. */
  suspectsQuery: UseResourceFirestoreDataReturnType<SuspectCardData>;
  /** Extended suspect data and its existing editing actions. */
  suspectsExtendedInfoQuery: UseResourceFirestoreDataReturnType<SuspectExtendedInfoData>;
};

export function SuspectsListing({ suspectsQuery, suspectsExtendedInfoQuery }: SuspectsListingProps) {
  const suspects = suspectsQuery.data ?? {};
  const extendedInfo = suspectsExtendedInfoQuery.data ?? {};

  const { addParam, queryParams } = useQueryParams();
  const { message } = App.useApp();
  const { token } = theme.useToken();
  const lastInvalidCount = useRef<string | null>(null);
  const [view, setView] = useState('cards');
  const rawFilters = queryParams.get('filters');
  const parsedFilters = useMemo(() => {
    try {
      return { value: parseSuspectFilters(rawFilters), error: null };
    } catch (error) {
      return {
        value: parseSuspectFilters(null),
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }, [rawFilters]);
  const filters = parsedFilters.value;
  const lastInvalidFilters = useRef<string | null>(null);
  useEffect(() => {
    if (!parsedFilters.error) {
      lastInvalidFilters.current = null;
      return;
    }
    if (lastInvalidFilters.current !== rawFilters) {
      lastInvalidFilters.current = rawFilters;
      void message.warning(`Invalid suspect filters in the URL were reset. ${parsedFilters.error}`);
    }
    addParam('filters', undefined, undefined, { replace: true });
  }, [addParam, message, parsedFilters.error, rawFilters]);
  const setFilters = (value: SuspectFilters) => {
    addParam(
      'filters',
      value.match === 'all' && value.rules.length === 0 ? undefined : JSON.stringify(value),
    );
  };
  const { visibleFields, updateFields } = useSuspectsDisplayFields();
  const { copyOnlyFields, updateCopyOnlyFields } = useSuspectsCopyOnlyFields();
  const { template, updateTemplate } = useSuspectCopyMessage();
  const copyToClipboard = useCopyToClipboardFunction();
  const showCopy = visibleFields.includes('copy');
  const showEdit = visibleFields.includes('edit');
  const showWarnings = visibleFields.includes('warnings');
  const showPhysicalInfo = visibleFields.some((field) =>
    ['gender', 'age', 'race', 'build', 'height', 'features', 'tags'].includes(field),
  );

  const variant = queryParams.get('variant') ?? 'gb';
  const sortBy = queryParams.get('sortBy') ?? 'id';
  const rawCardsPerRow = queryParams.get('cardsPerRow');
  const cardsPerRow = parsePageValue(rawCardsPerRow, 10);
  useEffect(() => {
    if (rawCardsPerRow === null || Number(rawCardsPerRow) === cardsPerRow) {
      lastInvalidCount.current = null;
      return;
    }
    if (lastInvalidCount.current !== rawCardsPerRow) {
      lastInvalidCount.current = rawCardsPerRow;
      void message.warning('Invalid cards per row in the URL was reset to 10.');
    }
    addParam('cardsPerRow', undefined, undefined, { replace: true });
  }, [addParam, cardsPerRow, message, rawCardsPerRow]);
  const activeFeature = queryParams.get('activeFeature') || '';
  const activeTag = queryParams.get('activeTag') || '';
  // Suspect id just to 'key' the drawer
  const suspectId = queryParams.get('suspectId');

  const [cardWidth, ref] = useCardWidth(cardsPerRow, { margin: 0, gap: 8, maxWidth: 192 });

  const suspectsList: SuspectCardData[] = useMemo(() => {
    return orderBy(
      Object.values(suspects),
      (e) => {
        if (sortBy === 'name.pt') return stringRemoveAccents(e.name.pt).toLowerCase();
        if (sortBy === 'name.en') return stringRemoveAccents(e.name.en).toLowerCase();
        return e[sortBy as keyof SuspectCardData] ?? e.id;
      },
      ['asc'],
    );
  }, [suspects, sortBy]);
  const { entries: filteredSuspects, activeCount } = useMemo(
    () => applySuspectFilters(suspectsList, extendedInfo, filters),
    [suspectsList, extendedInfo, filters],
  );

  const personalityOptions = useMemo(() => {
    const set = Object.values(extendedInfo).reduce((acc, info) => {
      if (info.tags) {
        info.tags.forEach((tag) => {
          acc.add(tag);
        });
      }
      return acc;
    }, new Set<string>());
    return Array.from(set).sort();
  }, [extendedInfo]);
  const previewSuspect = suspects[suspectId ?? ''] ?? filteredSuspects[0];
  const emptyDescription = activeCount ? 'No suspects match these filters.' : 'No suspects available.';

  const updateSuspectFeature = (suspectId: string, featureId: string) => {
    const suspect = suspects[suspectId];
    if (!suspect) return;

    const features = suspect.features || [];
    if (features.includes(featureId)) {
      // Remove feature
      suspectsQuery.addEntryToUpdate(suspectId, {
        ...suspect,
        features: features.filter((f) => f !== featureId),
      });
    } else {
      // Add feature
      suspectsQuery.addEntryToUpdate(suspectId, {
        ...suspect,
        features: [...features, featureId],
      });
    }
  };

  const _updateKeyValue = (suspectId: string, key: keyof SuspectCardData, value: unknown) => {
    const suspect = suspects[suspectId];
    if (!suspect) return;

    suspectsQuery.addEntryToUpdate(suspectId, {
      ...suspect,
      [key]: value,
    });
  };

  const columns: NonNullable<TableProps<SuspectCardData>['columns']> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 80,
      sorter: (a: SuspectCardData, b: SuspectCardData) => {
        return Number(a.id.split('-').at(-1)) - Number(b.id.split('-').at(-1));
      },
      render: (id: string, entry: SuspectCardData) => (
        <Flex
          align="center"
          gap={4}
          vertical
        >
          <Tag>{id}</Tag>
          <SuspectImageCard
            cardId={entry.id}
            cardWidth={cardWidth / 1.5}
            className="suspect__image"
          />
        </Flex>
      ),
    },
    {
      title: visibleFields.includes('namePT') ? 'Name (PT)' : 'Name (EN)',
      dataIndex: ['name', 'pt'],
      key: 'names',
      sorter: (a: SuspectCardData, b: SuspectCardData) => {
        const language = visibleFields.includes('namePT') ? 'pt' : 'en';
        return stringRemoveAccents(a.name[language].toLocaleLowerCase()).localeCompare(
          stringRemoveAccents(b.name[language].toLocaleLowerCase()),
        );
      },
      render: (_, entry: SuspectCardData) => {
        return (
          <Flex vertical>
            {visibleFields.includes('namePT') && <Typography.Text>{entry.name.pt}</Typography.Text>}
            {visibleFields.includes('nameEN') && <Typography.Text>{entry.name.en}</Typography.Text>}
          </Flex>
        );
      },
    },
    {
      title: 'Gender',
      dataIndex: 'gender',
      key: 'gender',
      sorter: (a: SuspectCardData, b: SuspectCardData) => a.gender.localeCompare(b.gender),
    },
    {
      title: 'Age',
      dataIndex: 'age',
      key: 'age',
      render: (age: number) => <Tag>{age}</Tag>,
      sorter: (a: SuspectCardData, b: SuspectCardData) => a.age.localeCompare(b.age),
    },
    {
      title: 'Race',
      dataIndex: 'race',
      key: 'race',
      sorter: (a: SuspectCardData, b: SuspectCardData) => a.race.localeCompare(b.race),
    },
    {
      title: 'Build',
      dataIndex: 'build',
      key: 'build',
      sorter: (a: SuspectCardData, b: SuspectCardData) => a.build.localeCompare(b.build),
    },
    {
      title: 'Height',
      dataIndex: 'height',
      key: 'height',
      sorter: (a: SuspectCardData, b: SuspectCardData) => a.height.localeCompare(b.height),
    },
    {
      title: 'Animal',
      key: 'animalType',
      sorter: (a: SuspectCardData, b: SuspectCardData) =>
        (extendedInfo[a.id]?.animal ?? '').localeCompare(extendedInfo[b.id]?.animal ?? ''),
      render: (_, entry: SuspectCardData) => extendedInfo[entry.id]?.animal || '-',
    },
    {
      title: 'Features',
      dataIndex: 'features',
      key: 'features',
      sorter: (a: SuspectCardData, b: SuspectCardData) => a.features.length - b.features.length,
      render: (features: string[], entry: SuspectCardData) => (
        <Flex
          gap={8}
          vertical
        >
          <Flex
            gap={8}
            wrap="wrap"
          >
            {features.map((feature) => (
              <Tag key={feature}>{feature}</Tag>
            ))}
          </Flex>
          {!!activeFeature && (
            <Flex
              className="mt-2 mb-4"
              gap={8}
            >
              <Typography.Text keyboard>{activeFeature}:</Typography.Text>
              <Switch
                checked={features?.includes(activeFeature)}
                checkedChildren={'✓'}
                onChange={() => updateSuspectFeature(entry.id, activeFeature)}
                unCheckedChildren={'✗'}
              />
            </Flex>
          )}
        </Flex>
      ),
    },
    {
      title: showCopy || showEdit ? 'Actions' : 'Quick edit',
      dataIndex: 'id',
      key: 'actions',
      width: 160,
      render: (id: string, entry: SuspectCardData) => (
        <Flex
          gap={6}
          vertical
        >
          {(showCopy || showEdit) && (
            <Flex
              className="suspects-listing__actions"
              gap={6}
            >
              {showCopy && (
                <SuspectCopyMessageButton
                  extendedInfo={extendedInfo[id]}
                  suspect={entry}
                  template={template}
                />
              )}
              {showEdit && (
                <Tooltip title="Edit suspect">
                  <Button
                    aria-label={`Edit ${id}`}
                    block
                    icon={<EditFilled />}
                    onClick={() => addParam('suspectId', id)}
                    size="small"
                  >
                    Edit
                  </Button>
                </Tooltip>
              )}
            </Flex>
          )}
          {!visibleFields.includes('features') && (
            <ActiveFeatureSwitch
              activeFeature={activeFeature}
              entry={entry}
              updateSuspectFeature={updateSuspectFeature}
            />
          )}
        </Flex>
      ),
    },
  ];
  const displayedColumns = columns.filter((column) => {
    if (column.key === 'id') return true;
    if (column.key === 'actions') {
      return showCopy || showEdit || (!visibleFields.includes('features') && !!activeFeature);
    }
    if (column.key === 'names') {
      return visibleFields.includes('namePT') || visibleFields.includes('nameEN');
    }
    return visibleFields.some((field) => field === column.key);
  });

  const onInfer = useInferFieldsFromTestimonies(suspectsExtendedInfoQuery.addEntryToUpdate);
  const [inferring, setInferring] = useState(false);
  const onInferForAll = () => {
    setInferring(true);
    Promise.resolve()
      .then(async () => {
        for (const entry of suspectsList) {
          // eslint-disable-next-line no-await-in-loop

          await onInfer(extendedInfo[entry.id] ?? createSuspectExtendedInfo(entry.id));
          await wait(300); // To avoid rate limits
        }
      })
      .finally(() => setInferring(false));
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: on purpose to log just once on mount
  useEffect(() => {
    printNameLogging(suspectsList);
  }, []);

  return (
    <section className="suspects-listing">
      <Flex
        align="center"
        className="suspects-listing__header"
        gap={12}
        justify="space-between"
        wrap
      >
        <div>
          <Typography.Title level={2}>Suspects</Typography.Title>
          <Typography.Text type="secondary">
            {activeCount
              ? `Showing ${filteredSuspects.length} of ${suspectsList.length} suspects`
              : `${suspectsList.length} total suspects`}
          </Typography.Text>
        </div>
        <Flex
          align="center"
          gap={8}
          wrap
        >
          <Tooltip title="Copy the filtered suspects with the selected display and copy-only fields as spreadsheet rows">
            <Button
              disabled={!filteredSuspects.length}
              icon={<CopyOutlined />}
              onClick={() =>
                copyToClipboard(
                  prepareSuspectsForClipboard(filteredSuspects, extendedInfo, visibleFields, copyOnlyFields),
                )
              }
            >
              Copy data
            </Button>
          </Tooltip>
          <Segmented
            aria-label="Listing view"
            onChange={(value) => setView(value)}
            options={[
              { value: 'cards', label: 'Cards', icon: <AppstoreOutlined /> },
              { value: 'table', label: 'Table', icon: <BarsOutlined /> },
            ]}
            value={view}
          />
        </Flex>
      </Flex>

      <SuspectsListingFilters
        extendedInfo={extendedInfo}
        onChange={setFilters}
        suspects={suspectsList}
        value={filters}
      />

      <SuspectsDisplaySettings
        copyOnlyFields={copyOnlyFields}
        onChange={updateFields}
        onCopyOnlyFieldsChange={updateCopyOnlyFields}
        visibleFields={visibleFields}
      />

      <Collapse
        className={clsx('suspects-listing__quick-edit', {
          'suspects-listing__quick-edit--sticky': !!activeFeature || !!activeTag,
        })}
        items={[
          {
            key: 'quick-edit',
            label: 'Quick edit',
            forceRender: true,
            children: (
              <>
                <Typography.Paragraph type="secondary">
                  Highlight a feature or tag to toggle it on each visible suspect. Highlights do not filter
                  the listing.
                  {view === 'table' && ' Tag switches are available in Cards view.'}
                </Typography.Paragraph>
                <Flex
                  align="start"
                  gap={16}
                  wrap
                >
                  <FeaturesFilterBar />
                  <ExtendedTagsFilterBar suspectsExtendedInfo={extendedInfo} />
                </Flex>
              </>
            ),
          },
        ]}
        size="small"
      />

      <Collapse
        items={[
          {
            key: 'tools',
            label: 'Copy message and inference tools',
            forceRender: true,
            children: (
              <Flex
                align="start"
                gap={16}
                justify="space-between"
                wrap
              >
                <SuspectCopyMessageEditor
                  onChange={updateTemplate}
                  previewExtendedInfo={extendedInfo[previewSuspect?.id ?? '']}
                  previewSuspect={previewSuspect}
                  template={template}
                />
                <Button
                  icon={<InteractionFilled />}
                  loading={inferring}
                  onClick={onInferForAll}
                  size="small"
                >
                  Infer info from Testimonies
                </Button>
              </Flex>
            ),
          },
        ]}
        size="small"
      />
      <SuspectLabelTransformEditorModal suspectsQuery={suspectsQuery} />

      <Image.PreviewGroup>
        {view === 'cards' && (
          <Flex
            align="stretch"
            className="suspects-listing__cards"
            gap={8}
            key={variant}
            ref={ref}
            wrap
          >
            {!filteredSuspects.length && <Empty description={emptyDescription} />}
            {filteredSuspects.map((entry) => {
              const extendedEntry = extendedInfo[entry.id] ?? createSuspectExtendedInfo(entry.id);

              return (
                <div
                  className="suspect"
                  key={entry.id}
                  style={{
                    width: `${cardWidth}px`,
                    background: token.colorBgContainer,
                    borderColor: token.colorBorderSecondary,
                    borderRadius: token.borderRadiusLG,
                  }}
                >
                  <TransparentButton
                    aria-label={`Edit label placement for ${entry.id}`}
                    onClick={() => addParam('editLabelId', entry.id)}
                  >
                    <SuspectImageCard
                      cardId={entry.id}
                      cardWidth={Math.max(cardWidth - 18, 1)}
                      className="suspect__image"
                      preview={false}
                    />
                  </TransparentButton>

                  <div className="suspect__name">
                    <Flex
                      align="center"
                      gap={3}
                      wrap
                    >
                      <Tag>{entry.id}</Tag>
                      {showWarnings && !extendedEntry.prompt && (
                        <Tooltip title="Missing prompt">
                          <MessageFilled style={{ color: 'red' }} />
                        </Tooltip>
                      )}
                      {showWarnings && !extendedEntry.description?.trim() && (
                        <Tooltip title="Missing description">
                          <FileTextOutlined
                            aria-label={`Missing description for ${entry.id}`}
                            style={{ color: 'red' }}
                          />
                        </Tooltip>
                      )}
                      {showWarnings &&
                        (!entry.labelTransform ||
                          (entry.labelTransform === '0|0' && (
                            <Tooltip title="Missing label transform">
                              <CodeOutlined style={{ color: 'red' }} />
                            </Tooltip>
                          )))}
                      {visibleFields.includes('animal') && !!extendedEntry.animal && (
                        <Tooltip title={`Animal: ${extendedEntry.animal}`}>
                          <GitlabFilled
                            aria-label={`Animal indicator for ${entry.id}`}
                            style={{ color: 'sandybrown' }}
                          />
                        </Tooltip>
                      )}
                      {showWarnings && visibleFields.includes('age') && !entry.age && (
                        <Tooltip title="Missing age">
                          <FileExclamationOutlined style={{ color: 'orange' }} />
                        </Tooltip>
                      )}
                      {showWarnings && visibleFields.includes('race') && !entry.race && (
                        <Tooltip title="Missing race">
                          <FileExclamationOutlined style={{ color: 'orange' }} />
                        </Tooltip>
                      )}
                    </Flex>
                    {visibleFields.includes('namePT') && (
                      <div
                        style={{ backgroundColor: showWarnings && !entry.name.pt ? 'red' : 'transparent' }}
                      >
                        🇧🇷 <Typography.Text>{entry.name.pt}</Typography.Text>
                      </div>
                    )}
                    {visibleFields.includes('personaPT') && (
                      <Typography.Paragraph
                        className={clsx({ 'missing-value': showWarnings && !entry.persona?.pt })}
                        ellipsis={{
                          tooltip: entry.persona?.pt,
                        }}
                        italic
                        style={{ marginBottom: 0 }}
                        type="secondary"
                      >
                        <small>{entry.persona?.pt || '-'}</small>
                      </Typography.Paragraph>
                    )}
                    {visibleFields.includes('nameEN') && (
                      <div
                        style={{ backgroundColor: showWarnings && !entry.name.en ? 'red' : 'transparent' }}
                      >
                        🇺🇸 <Typography.Text>{entry.name.en}</Typography.Text>
                      </div>
                    )}
                    {visibleFields.includes('personaEN') && (
                      <Typography.Paragraph
                        className={clsx({ 'missing-value': showWarnings && !entry.persona?.en })}
                        ellipsis={{
                          tooltip: entry.persona?.en,
                        }}
                        italic
                        style={{ marginBottom: 0 }}
                        type="secondary"
                      >
                        <small>{entry.persona?.en || '-'}</small>
                      </Typography.Paragraph>
                    )}

                    {visibleFields.includes('animalType') && !!extendedEntry.animal && (
                      <Typography.Text>Animal: {extendedEntry.animal}</Typography.Text>
                    )}
                    {showPhysicalInfo && (
                      <div
                        className="suspect__info"
                        style={showWarnings ? getHeightBuildAlert(entry) : undefined}
                      >
                        {visibleFields.some((field) => ['gender', 'age', 'race'].includes(field)) && (
                          <div>
                            {(visibleFields.includes('gender') || visibleFields.includes('age')) && (
                              <div>
                                {visibleFields.includes('gender') &&
                                  (entry.gender === 'male' ? <ManOutlined /> : <WomanOutlined />)}
                                {visibleFields.includes('age') && <> {entry.age}</>}
                              </div>
                            )}
                            {visibleFields.includes('race') && (
                              <div>
                                <em>{entry.race}</em>
                              </div>
                            )}
                          </div>
                        )}
                        {visibleFields.includes('build') && (
                          <div
                            className="uppercase"
                            title={`Build: ${entry.build}`}
                          >
                            <ColumnWidthOutlined />
                            <br />
                            {entry.build.charAt(0)}
                          </div>
                        )}
                        {visibleFields.includes('height') && (
                          <div
                            className="uppercase"
                            title={`Height: ${entry.height}`}
                          >
                            <ColumnHeightOutlined />
                            <br />
                            {entry.height.charAt(0)}
                          </div>
                        )}
                        {visibleFields.includes('features') && (
                          <div className={clsx({ 'missing-value': showWarnings && !entry.features?.length })}>
                            {entry?.features?.length ?? 0} feats
                          </div>
                        )}
                        {visibleFields.includes('tags') && (
                          <div
                            className={clsx({
                              'missing-value': showWarnings && !extendedEntry?.tags?.length,
                              'missing-value-alt': showWarnings && !extendedEntry?.description,
                            })}
                          >
                            {extendedEntry?.tags?.length ?? 0} tags
                          </div>
                        )}
                      </div>
                    )}
                    {(showCopy || showEdit) && (
                      <Flex
                        className="suspects-listing__actions"
                        gap={6}
                      >
                        {showCopy && (
                          <SuspectCopyMessageButton
                            extendedInfo={extendedInfo[entry.id]}
                            suspect={entry}
                            template={template}
                          />
                        )}
                        {showEdit && (
                          <Tooltip title="Edit suspect">
                            <Button
                              aria-label={`Edit ${entry.id}`}
                              block
                              danger={showWarnings && (!entry?.features || entry?.features?.length < 2)}
                              icon={<EditFilled />}
                              onClick={() => addParam('suspectId', entry.id)}
                              size="small"
                            >
                              Edit
                            </Button>
                          </Tooltip>
                        )}
                      </Flex>
                    )}

                    <ActiveFeatureSwitch
                      activeFeature={activeFeature}
                      entry={entry}
                      updateSuspectFeature={updateSuspectFeature}
                    />

                    <ActiveExtendedTagSwitch
                      activeTag={activeTag}
                      addEntryToUpdate={suspectsExtendedInfoQuery.addEntryToUpdate}
                      entry={extendedEntry}
                    />
                  </div>
                </div>
              );
            })}
          </Flex>
        )}

        {view === 'table' && (
          <Table
            columns={displayedColumns}
            dataSource={filteredSuspects}
            locale={{ emptyText: emptyDescription }}
            pagination={false}
            rowKey="id"
            scroll={{ x: 'max-content' }}
          />
        )}
      </Image.PreviewGroup>
      <SuspectDrawer
        addExtendedInfoEntryToUpdate={suspectsExtendedInfoQuery.addEntryToUpdate}
        addSuspectEntryToUpdate={suspectsQuery.addEntryToUpdate}
        key={suspectId}
        personalityOptions={personalityOptions}
        suspects={suspects}
        suspectsExtendedInfos={suspectsExtendedInfoQuery.data}
      />
    </section>
  );
}

const hairLengthFeatures =
  FEATURES_BY_GROUP.find((g) => g.title === 'Hair Length')?.features.map((f) => f.id) || [];
const hairColorFeatures =
  FEATURES_BY_GROUP.find((g) => g.title === 'Hair Color')?.features.map((f) => f.id) || [];

const getHeightBuildAlert = (entry: SuspectCardData) => {
  if (!entry.build || !entry.height || entry.build.length === 1 || entry.height.length === 1) {
    return { borderColor: 'red' };
  }
  if (entry.features.includes('noHairInfo')) {
    return {};
  }
  // If any hair length is missing in features, flag it
  if (!entry.features.some((feature) => hairLengthFeatures.includes(feature))) {
    return { borderColor: 'orange' };
  }

  // If any hair color is missing in features, flag it
  if (!entry.features.some((feature) => hairColorFeatures.includes(feature))) {
    return { borderColor: 'orange' };
  }

  return {};
};

const printNameLogging = (suspectsList: SuspectCardData[]) => {
  console.log('ALL NAMES PT');
  console.log(orderBy(suspectsList.map((s) => s.name.pt).filter(Boolean)).join(', '));
  // log duplicated names
  const duplicatedNamesPT = suspectsList
    .filter((s) => s.deck === 'adult')
    .map((s) => s.name.pt)
    .filter(Boolean)
    .reduce(
      (acc, name) => {
        acc[name] = (acc[name] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  console.log('DUPLICATED NAMES PT');
  console.log(
    Object.entries(duplicatedNamesPT)
      .filter(([, count]) => count > 1)
      .map(([name, count]) => `${name} (${count})`)
      .join(', '),
  );

  console.log('ALL NAMES EN');
  console.log(orderBy(suspectsList.map((s) => s.name.en).filter(Boolean)).join(', '));
  const duplicatedNamesEN = suspectsList
    .filter((s) => s.deck === 'adult')
    .map((s) => s.name.en)
    .filter(Boolean)
    .reduce(
      (acc, name) => {
        acc[name] = (acc[name] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  console.log('DUPLICATED NAMES EN');
  console.log(
    Object.entries(duplicatedNamesEN)
      .filter(([, count]) => count > 1)
      .map(([name, count]) => `${name} (${count})`)
      .join(', '),
  );
};
