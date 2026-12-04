import {
  AppstoreOutlined,
  BarsOutlined,
  CodeOutlined,
  ColumnHeightOutlined,
  ColumnWidthOutlined,
  EditFilled,
  FileExclamationOutlined,
  GitlabFilled,
  InteractionFilled,
  ManOutlined,
  MessageFilled,
  WomanOutlined,
} from '@ant-design/icons';
import { TransparentButton } from '@components/Common';
import { IdTag } from '@components/Common/IdTag';
import { useCardWidth } from '@hooks/useCardWidth';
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
import { ActiveExtendedTagSwitch, ExtendedTagsFilterBar } from './ExtendedTagsFilterBar';
import { ActiveFeatureSwitch, FeaturesFilterBar } from './FeaturesFilterBar';
import { FEATURES_BY_GROUP } from './options';
import { PromptBuilder, PromptButton } from './PromptBuilder';
import { SuspectLabelTransformEditorModal } from './SuspectCard';
import { SuspectDrawer } from './SuspectDrawer';
import { SuspectImageCard } from './SuspectImageCard';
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

  // biome-ignore lint/correctness/useExhaustiveDependencies: no need to re-create for the functions
  const columns: TableProps<SuspectCardData>['columns'] = useMemo(() => {
    return [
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
            <Flex
              align="center"
              gap={6}
            >
              <Tag>{id}</Tag>{' '}
              {!!extendedInfo[entry.id] && (
                <PromptButton
                  extendedInfo={extendedInfo[entry.id]}
                  suspect={entry}
                />
              )}
            </Flex>
            <SuspectImageCard
              cardId={entry.id}
              cardWidth={cardWidth / 1.5}
              className="suspect__image"
            />
          </Flex>
        ),
      },
      {
        title: 'Name (PT)',
        dataIndex: ['name', 'pt'],
        key: 'name.pt',
        sorter: (a: SuspectCardData, b: SuspectCardData) => {
          return stringRemoveAccents(a.name.pt.toLocaleLowerCase()).localeCompare(
            stringRemoveAccents(b.name.pt.toLocaleLowerCase()),
          );
        },
        render: (_, entry: SuspectCardData) => {
          return (
            <Flex vertical>
              <Typography.Text>{entry.name.pt}</Typography.Text>
              <Typography.Text>{entry.name.en}</Typography.Text>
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
        title: 'Edit',
        dataIndex: 'id',
        key: 'edit',
        width: 80,
        render: (id: string) => (
          <Button
            aria-label={`Edit ${id}`}
            block
            onClick={() => addParam('suspectId', id)}
            size="small"
          >
            <EditFilled /> Edit
          </Button>
        ),
      },
    ];
  }, [activeFeature, cardWidth]);

  const onInfer = useInferFieldsFromTestimonies(suspectsExtendedInfoQuery.addEntryToUpdate);
  const [inferring, setInferring] = useState(false);
  const onInferForAll = () => {
    setInferring(true);
    Promise.resolve()
      .then(async () => {
        for (const entry of suspectsList) {
          // eslint-disable-next-line no-await-in-loop

          await onInfer(extendedInfo[entry.id]);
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
          <Typography.Text type="secondary">{suspectsList.length} total suspects</Typography.Text>
        </div>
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

      <Collapse
        className="suspects-listing__quick-edit"
        defaultActiveKey={['quick-edit']}
        items={[
          {
            key: 'quick-edit',
            label: 'Quick edit',
            forceRender: true,
            children: (
              <>
                <Typography.Paragraph type="secondary">
                  Highlight a feature or tag to toggle it on each suspect. All suspects stay visible.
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
        defaultActiveKey={['tools']}
        items={[
          {
            key: 'tools',
            label: 'Prompt and inference tools',
            forceRender: true,
            children: (
              <Flex
                align="start"
                gap={16}
                justify="space-between"
                wrap
              >
                <PromptBuilder />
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
            {suspectsList.map((entry) => {
              const extendedEntry = extendedInfo?.[entry.id] ?? {};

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
                      <IdTag>{entry.id}</IdTag>{' '}
                      <PromptButton
                        extendedInfo={extendedEntry}
                        suspect={entry}
                      />{' '}
                      {!extendedEntry.prompt && (
                        <Tooltip title="Missing prompt">
                          <MessageFilled style={{ color: 'red' }} />
                        </Tooltip>
                      )}
                      {!entry.labelTransform ||
                        (entry.labelTransform === '0|0' && (
                          <Tooltip title="Missing label transform">
                            <CodeOutlined style={{ color: 'red' }} />
                          </Tooltip>
                        ))}
                      {!!extendedEntry.animal && (
                        <Tooltip title={`Animal: ${extendedEntry.animal}`}>
                          <GitlabFilled style={{ color: 'sandybrown' }} />
                        </Tooltip>
                      )}
                      {!entry.age && (
                        <Tooltip title="Missing age">
                          <FileExclamationOutlined style={{ color: 'orange' }} />
                        </Tooltip>
                      )}
                      {!entry.race && (
                        <Tooltip title="Missing race">
                          <FileExclamationOutlined style={{ color: 'orange' }} />
                        </Tooltip>
                      )}
                    </Flex>
                    <div style={{ backgroundColor: !entry.name.pt ? 'red' : 'transparent' }}>
                      🇧🇷 <Typography.Text copyable>{entry.name.pt}</Typography.Text>
                    </div>
                    <Typography.Paragraph
                      className={clsx({ 'missing-value': !entry.persona?.pt })}
                      ellipsis={{
                        tooltip: entry.persona?.pt,
                      }}
                      italic
                      style={{ marginBottom: 0 }}
                      type="secondary"
                    >
                      <small>{entry.persona?.pt || '-'}</small>
                    </Typography.Paragraph>
                    <div style={{ backgroundColor: !entry.name.en ? 'red' : 'transparent' }}>
                      🇺🇸 <Typography.Text copyable>{entry.name.en}</Typography.Text>
                    </div>
                    <Typography.Paragraph
                      className={clsx({ 'missing-value': !entry.persona?.en })}
                      ellipsis={{
                        tooltip: entry.persona?.en,
                      }}
                      italic
                      style={{ marginBottom: 0 }}
                      type="secondary"
                    >
                      <small>{entry.persona?.en || '-'}</small>
                    </Typography.Paragraph>

                    <div
                      className="suspect__info"
                      style={getHeightBuildAlert(entry)}
                    >
                      <div>
                        <div>
                          {entry.gender === 'male' ? <ManOutlined /> : <WomanOutlined />} {entry.age}
                        </div>
                        <div>
                          <em>{entry.race}</em>
                        </div>
                      </div>
                      <div
                        className="uppercase"
                        title={`Build: ${entry.build}`}
                      >
                        <ColumnWidthOutlined />
                        <br />
                        {entry.build.charAt(0)}
                      </div>
                      <div
                        className="uppercase"
                        title={`Height: ${entry.height}`}
                      >
                        <ColumnHeightOutlined />
                        <br />
                        {entry.height.charAt(0)}
                      </div>
                      <div className={clsx({ 'missing-value': !entry.features?.length })}>
                        {entry?.features?.length ?? 0} feats
                      </div>
                      <div
                        className={clsx({
                          'missing-value': !extendedEntry?.tags?.length,
                          'missing-value-alt': !extendedEntry?.description,
                        })}
                      >
                        {extendedEntry?.tags?.length ?? 0} tags
                      </div>
                    </div>
                    <Button
                      aria-label={`Edit ${entry.id}`}
                      block
                      danger={!entry?.features || entry?.features?.length < 2}
                      onClick={() => addParam('suspectId', entry.id)}
                      size="small"
                    >
                      <EditFilled /> Edit
                    </Button>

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
            columns={columns}
            dataSource={suspectsList}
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
