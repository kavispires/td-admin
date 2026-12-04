import { DualLanguageTextField } from '@components/Common/EditableFields';
import { CopyToClipboardButton } from '@components/CopyToClipboardButton';
import { useCopyToClipboardFunction } from '@hooks/useCopyToClipboardFunction';
import { useQueryParams } from '@hooks/useQueryParams';
import { useTableExpandableRows } from '@hooks/useTableExpandableRows';
import { useTablePagination } from '@hooks/useTablePagination';
import type { CrimeSceneTileData, CrimesHediondosCardData } from '@types';
import {
  Button,
  Flex,
  Input,
  Space,
  Table,
  type TableColumnsType,
  Tabs,
  type TabsProps,
  Typography,
} from 'antd';
import clsx from 'clsx';
import { cloneDeep } from 'lodash';
import { CrimeItemCard } from './CrimeItemCard';
import type { CrimesHediondosInnerContentProps } from './CrimesHediondosContent';

export function CrimeTableContent({
  isReady,
  rows,
  onUpdateCard,
  weapons,
  evidence,
  locations,
  victims,
  scenes,
}: CrimesHediondosInnerContentProps & {
  weapons: CrimesHediondosCardData[];
  evidence: CrimesHediondosCardData[];
  locations: CrimesHediondosCardData[];
  victims: CrimesHediondosCardData[];
  scenes: Dictionary<CrimeSceneTileData>;
}) {
  const { queryParams, addParams } = useQueryParams();
  const type = queryParams.get('type');

  const tabs: TabsProps['items'] = [
    {
      key: 'all',
      label: 'All',
      children: (
        <CrimeTable
          isReady={isReady && (!type || type === 'all')}
          onUpdateCard={onUpdateCard}
          rows={rows}
          scenes={scenes}
        />
      ),
    },
    {
      key: 'weapons',
      label: 'Weapons',
      children: (
        <CrimeTable
          isReady={isReady && type === 'weapons'}
          onUpdateCard={onUpdateCard}
          rows={weapons}
          scenes={scenes}
        />
      ),
    },
    {
      key: 'evidence',
      label: 'Evidence',
      children: (
        <CrimeTable
          isReady={isReady && type === 'evidence'}
          onUpdateCard={onUpdateCard}
          rows={evidence}
          scenes={scenes}
        />
      ),
    },
    {
      key: 'locations',
      label: 'Locations',
      children: (
        <CrimeTable
          isReady={isReady && type === 'locations'}
          onUpdateCard={onUpdateCard}
          rows={locations}
          scenes={scenes}
        />
      ),
    },
    {
      key: 'victims',
      label: 'Victims',
      children: (
        <CrimeTable
          isReady={isReady && type === 'victims'}
          onUpdateCard={onUpdateCard}
          rows={victims}
          scenes={scenes}
        />
      ),
    },
  ];

  const onChangeTab = (key: string) => {
    addParams({ type: key, page: '1' });
  };

  return (
    <div className="my-4">
      <Tabs
        activeKey={type || 'all'}
        items={tabs}
        onChange={onChangeTab}
      />
    </div>
  );
}

export function CrimeTable({
  isReady,
  rows,
  onUpdateCard,
  scenes,
}: CrimesHediondosInnerContentProps & { scenes: Dictionary<CrimeSceneTileData> }) {
  const onCopyToClipboard = useCopyToClipboardFunction();
  const paginationProps = useTablePagination({ total: rows.length, showQuickJumper: true, isReady });

  const editName = (name: string, language: 'pt' | 'en', card: CrimesHediondosCardData) => {
    const copy = cloneDeep(card);
    copy.name[language] = name;
    onUpdateCard(copy);
  };

  const columns: TableColumnsType<CrimesHediondosCardData> = [
    Table.EXPAND_COLUMN,
    {
      title: 'Id',
      dataIndex: 'id',
      key: 'id',
      render: (id: string) => (
        <span>
          {id}
          <CopyToClipboardButton content={id} />
        </span>
      ),
      sorter: (a, b) => a.id.localeCompare(b.id),
    },
    {
      title: 'Card',
      dataIndex: 'itemId',
      key: 'itemId',
      render: (_, record) => (
        <Flex
          align="center"
          gap={8}
        >
          <CrimeItemCard
            cardWidth={70}
            item={record}
          />
          <div>
            <Input
              defaultValue={record.itemId}
              onBlur={(e) => {
                console.log(e?.target?.value);
                console.log('onBlur');
                if (e?.target?.value && e?.target?.value !== record.itemId) {
                  const copy = cloneDeep(record);
                  copy.itemId = e?.target?.value;
                  onUpdateCard(copy);
                }
              }}
              size="small"
            />
          </div>
        </Flex>
      ),
    },
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) => a.name.en.localeCompare(b.name.en),
      render: (name, record) => (
        <Space
          orientation="vertical"
          style={{ minWidth: 150 }}
        >
          <DualLanguageTextField
            language="en"
            onPressEnter={(e: any) => editName(e.target?.value || record.name.en, 'en', record)}
            value={name}
          />
          <DualLanguageTextField
            language="pt"
            onPressEnter={(e: any) => editName(e.target?.value || record.name.pt, 'pt', record)}
            value={name}
          />
        </Space>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (type: string) => <span>{type}</span>,
      sorter: (a, b) => a.type.localeCompare(b.type),
    },
  ];

  const expandableProps = useTableExpandableRows<CrimesHediondosCardData>({
    maxExpandedRows: 1,
    expandedRowRender: (record) => (
      <CardSceneLikelihood
        card={record}
        scenes={scenes}
      />
    ),
  });

  const onCopyPageCards = () => {
    if (paginationProps) {
      const { current = 1, pageSize = 10 } = paginationProps;
      const pageRows = rows.slice((current - 1) * pageSize, current * pageSize);

      const result: string[] = [];

      pageRows.forEach((row, index) => {
        result.push(`${index + 1}) ${row.name.en}}`);
      });
      console.log(result);
      onCopyToClipboard(result.join('\n'));
    }
  };

  return (
    <div className="my-4">
      <Space className="mb-4">
        <Typography>{rows.length} cards total</Typography>

        <Button onClick={onCopyPageCards}>Copy Page Cards</Button>
      </Space>

      <Table
        columns={columns}
        dataSource={rows}
        expandable={expandableProps}
        pagination={paginationProps}
        rowKey="id"
      />
    </div>
  );
}

type CardSceneLikelihoodProps = {
  card: CrimesHediondosCardData;
  scenes: Dictionary<CrimeSceneTileData>;
};

function CardSceneLikelihood({ card, scenes }: CardSceneLikelihoodProps) {
  return (
    <div>
      <Typography.Title level={5}>Scene Likelihood</Typography.Title>

      <div className="likelihood">
        {Object.values(scenes).map((scene) => {
          const [mostLikely, secondMostLikely] = card.likelihood?.[scene.id] ?? [];
          const hasMostLikely = mostLikely !== undefined;
          const likelyData = scene.values?.[mostLikely]?.en;
          const hasSecondMostLikely = secondMostLikely !== undefined;
          const secondLikelyData = scene.values?.[secondMostLikely]?.en;
          return (
            <div
              className="likelihood-entry"
              key={scene.id}
            >
              <div className="bold">{scene.title.en}</div>
              <div
                className={clsx('likely-result', { 'likely-result--no-data': !hasMostLikely || !likelyData })}
              >
                {likelyData ? likelyData : 'No most likely value'}
              </div>
              <div
                className={clsx('likely-result--2', {
                  'likely-result--no-data': !hasSecondMostLikely || !secondLikelyData,
                })}
              >
                {secondLikelyData ? secondLikelyData : 'No second most likely value'}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
