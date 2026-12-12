import { AppstoreOutlined, EyeFilled, NotificationFilled, SkinFilled } from '@ant-design/icons';
import { CopyToClipboardButton } from '@components/CopyToClipboardButton';
import { CanvasSVG } from '@components/Daily/CanvasSVG';
import { ImageCard } from '@components/Images/ImageCard';
import { AlienSign, Item } from '@components/Sprites';
import { SuspectImageCard } from '@components/Suspects/SuspectImageCard';
import type { ArteRuimCardData } from '@types';
import { Alert, Button, Flex, Popover, Space, type TableColumnsType, Tag, Typography } from 'antd';
import { format, parseISO } from 'date-fns';
import { truncate } from 'lodash';
import type { ReactNode } from 'react';
import type { DailyEntry } from './hooks';

function EntryCell({ children }: { children: ReactNode }) {
  return (
    <Space
      orientation="vertical"
      style={{ maxWidth: 120 }}
    >
      {children}
    </Space>
  );
}

function GameNumber({ children }: { children: number }) {
  return <Tag color="cyan">#{children}</Tag>;
}

function GameInfo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Typography.Text>
      <strong>{label}:</strong> {children}
    </Typography.Text>
  );
}

function GamePopover({ children, entry }: { children: ReactNode; entry: unknown }) {
  return (
    <Popover
      content={children}
      title={
        <Flex justify="space-between">
          <Typography.Text>Sneak Peek</Typography.Text>
          <CopyToClipboardButton content={JSON.stringify(entry)} />
        </Flex>
      }
      trigger="click"
    >
      <Button icon={<EyeFilled />} />
    </Popover>
  );
}

export const dailyColumns: TableColumnsType<DailyEntry> = [
  {
    title: 'Id',
    dataIndex: 'id',
    key: 'id',
    fixed: 'left',
    render: (id: DailyEntry['id']) => (
      <Typography.Text>
        {id} <br /> {format(parseISO(id), 'EEEE')}
      </Typography.Text>
    ),
  },
  {
    title: 'Alienado',
    dataIndex: ['challenges', 'alienado'],
    key: 'alienado',
    render: (entry: DailyEntry['challenges']['alienado']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, itemsIds, attributes } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Items">{itemsIds.length}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              style={{ maxWidth: '300px' }}
              vertical
            >
              <Space wrap>
                {attributes.map((req) => (
                  <AlienSign
                    key={req.spriteId}
                    signId={req.spriteId}
                    width={48}
                  />
                ))}
              </Space>
              <Space wrap>
                {itemsIds.map((itemId) => (
                  <Item
                    itemId={itemId}
                    key={itemId}
                    width={48}
                  />
                ))}
              </Space>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Aqui O',
    dataIndex: ['challenges', 'aqui-o'],
    key: 'aqui-o',
    render: (entry: DailyEntry['challenges']['aqui-o']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, setId, title, itemsIds } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="SetId">{setId}</GameInfo>
          <GameInfo label="Title">{title.pt}</GameInfo>
          <GameInfo label="Items">{itemsIds.length}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              style={{ maxWidth: 500 }}
              wrap
            >
              {itemsIds.map((itemId) => (
                <Item
                  itemId={itemId}
                  key={itemId}
                  width={48}
                />
              ))}
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Arte Ruim',
    dataIndex: ['challenges', 'arte-ruim'],
    key: 'arte-ruim',
    render: (entry: DailyEntry['challenges']['arte-ruim']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, cardId, text, drawings } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="CardId">{cardId}</GameInfo>
          <GameInfo label="Drawings">{drawings.length}</GameInfo>
          <GamePopover entry={entry}>
            <Flex
              gap={6}
              vertical
            >
              <div>
                "
                {text
                  .split('')
                  .map((l: string, i: number) => (i < 2 || l === ' ' ? l : '⏹'))
                  .join('')}
                "
              </div>
              <Space wrap>
                {drawings.map((d: string) => (
                  <CanvasSVG
                    className="canvas"
                    drawing={d}
                    height={75}
                    key={d}
                    width={75}
                  />
                ))}
              </Space>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Conjuntos',
    dataIndex: ['challenges', 'conjuntos'],
    key: 'conjuntos',
    render: (entry: DailyEntry['challenges']['conjuntos']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, rule1, intersectingThing, rule2, title, things } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Title">{title}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              vertical
            >
              <span>{title}</span>
              <Flex gap={6}>
                <Item
                  itemId={rule1.thing.id}
                  width={48}
                />
                <Item
                  itemId={intersectingThing.id}
                  width={48}
                />
                <Item
                  itemId={rule2.thing.id}
                  width={48}
                />
              </Flex>
              <Flex gap={6}>
                {things.map((thing) => (
                  <Flex
                    key={thing.id}
                    vertical
                  >
                    <Item
                      itemId={thing.id}
                      width={35}
                    />
                    <Tag>{thing.rule}</Tag>
                  </Flex>
                ))}
              </Flex>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Épocas',
    dataIndex: ['challenges', 'epocas'],
    key: 'epocas',
    render: (entry: DailyEntry['challenges']['epocas']) => {
      if (!entry) return <Tag>Not available</Tag>;

      return (
        <EntryCell>
          <GameNumber>{entry.number}</GameNumber>
          <GameInfo label="Events">{entry.events.length}</GameInfo>
          <GamePopover entry={entry}>
            <Space
              orientation="vertical"
              style={{ maxWidth: 400 }}
            >
              {entry.events.map(({ year, event }) => (
                <GameInfo
                  key={year}
                  label={String(year)}
                >
                  {event}
                </GameInfo>
              ))}
            </Space>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Filmaço',
    dataIndex: ['challenges', 'filmaco'],
    key: 'filmaco',
    render: (entry: DailyEntry['challenges']['filmaco']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }
      const { number, setId, title, year } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="SetId">{setId}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              vertical
            >
              <span>Year: {year}</span>

              <span>
                Title:{' '}
                {title
                  .split('')
                  .map((l: string, i: number) => (i < 1 || l === ' ' ? l : '⏹'))
                  .join('')}
              </span>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Investigação',
    dataIndex: ['challenges', 'investigacao'],
    key: 'investigacao',
    render: (entry: DailyEntry['challenges']['investigacao']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, statements, additionalStatements, suspects, culpritId } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Suspects">{suspects.length}</GameInfo>
          <GameInfo label="Culprit">{culpritId}</GameInfo>
          <GameInfo label="Statements">{statements.length}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              vertical
            >
              <Space
                style={{
                  maxHeight: 200,
                  overflowY: 'auto',
                  display: 'grid',
                  gridTemplateColumns: `repeat(${Math.ceil(suspects.length / 4)}, 50px)`,
                  gap: '8px',
                }}
                wrap
              >
                {suspects.map((suspect) => (
                  <SuspectImageCard
                    cardId={suspect.id}
                    cardWidth={48}
                    // className={clsx({ 'red-border': suspect.id === culpritId })}
                    key={suspect.id}
                  />
                ))}
              </Space>

              <Space
                style={{ maxHeight: 200, overflowY: 'auto' }}
                vertical
              >
                {statements.map((statement) => (
                  <Alert
                    banner
                    icon={statement.type === 'testimony' ? <NotificationFilled /> : <SkinFilled />}
                    key={statement.key}
                    showIcon
                    title={statement.text}
                    type="info"
                  />
                ))}

                {additionalStatements.map((statement) => (
                  <Alert
                    banner
                    icon={<AppstoreOutlined />}
                    key={statement.key}
                    showIcon
                    title={statement.text}
                    type="warning"
                  />
                ))}
              </Space>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Mapeamento',
    dataIndex: ['challenges', 'mapeamento'],
    key: 'mapeamento',
    render: (entry: DailyEntry['challenges']['mapeamento']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }
      const { number, setId, location } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="SetId">
            {'*'.repeat(setId.length)} ({setId.length})
          </GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              vertical
            >
              <span>
                Location:{' '}
                {location
                  .split('')
                  .map((l: string, i: number) => (i < 1 || l === ' ' ? l : '⏹'))
                  .join('')}
              </span>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Organiku',
    dataIndex: ['challenges', 'organiku'],
    key: 'organiku',
    render: (entry: DailyEntry['challenges']['organiku']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, setId, title, grid, defaultRevealedIndexes } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>
          <GameInfo label="SetId">{setId}</GameInfo>
          <GameInfo label="Title">{title}</GameInfo>

          <GamePopover entry={entry}>
            <div
              className="grid"
              style={{ gridTemplateColumns: `repeat(${grid?.length % 5 === 0 ? 5 : 6}, 1fr)`, gap: '8px' }}
            >
              {(grid ?? []).map((itemId, index) => (
                <div
                  className="grid-item"
                  key={`${itemId}-${index}`}
                >
                  <Item
                    className={defaultRevealedIndexes.includes(index) ? 'red-border' : ''}
                    itemId={!defaultRevealedIndexes.includes(index) ? '0' : itemId || '0'}
                    width={48}
                  />
                </div>
              ))}
            </div>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Palavreado',
    dataIndex: ['challenges', 'palavreado'],
    key: 'palavreado',
    render: (entry: DailyEntry['challenges']['palavreado']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, letters, keyword, words, scoringWords = [] } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Letters">{letters.length}</GameInfo>
          <GameInfo label="Keyword">{keyword}</GameInfo>

          <GamePopover entry={entry}>
            <Space orientation="vertical">
              {words.map((word: string, index: number) => (
                <span key={`${number}-${word}`}>
                  {word
                    .split('')
                    .map((l: string, i: number) => (i === index || l === ' ' ? l : '⏹'))
                    .join('')}
                </span>
              ))}
            </Space>
            <Flex>
              <GameInfo label="Scoring Words">{scoringWords.length}</GameInfo>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Pânico',
    dataIndex: ['challenges', 'panico'],
    key: 'panico',
    render: (entry: DailyEntry['challenges']['panico']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, hashId, buttons } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>
          <GameInfo label="Buttons">{buttons.length}</GameInfo>
          <GameInfo label="HashId">{truncate(hashId, { length: 9 })}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              style={{ maxWidth: 500 }}
              vertical
            >
              <Typography.Text copyable>Full Hash: {hashId}</Typography.Text>
              <Space
                orientation="vertical"
                style={{ maxHeight: 400, overflowY: 'auto' }}
              >
                {buttons.map((button) => (
                  <Typography.Text
                    code
                    key={button}
                  >
                    {button}
                  </Typography.Text>
                ))}
              </Space>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Pirralhos',
    dataIndex: ['challenges', 'pirralhos'],
    key: 'pirralhos',
    render: (entry: DailyEntry['challenges']['pirralhos']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, hashId, kids, liarsIds, possibleLiars } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="HashId">{truncate(hashId, { length: 9 })}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              style={{ maxWidth: 300 }}
              vertical
            >
              <Flex
                gap={6}
                wrap
              >
                {kids.map((kid) => (
                  <ImageCard
                    cardId={kid.kidId}
                    cardWidth={48}
                    key={kid.kidId}
                  />
                ))}
              </Flex>
              <span>Kids: {kids.length}</span>
              <span>Culprits: 1</span>
              <span>Actual Liars: {liarsIds.length}</span>
              <span>Possible Liars: {possibleLiars}</span>
              <Typography.Text
                copyable
                ellipsis
              >
                Full Hash: {hashId}
              </Typography.Text>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Portais',
    dataIndex: ['challenges', 'portais'],
    key: 'portais',
    render: (entry: DailyEntry['challenges']['portais']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, setId, corridors } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="SetId">{truncate(setId, { length: 9 })}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              vertical
            >
              {corridors.map((c) => (
                <Flex
                  gap={6}
                  key={c.passcode}
                  vertical
                >
                  <span>
                    Passcode: {c.passcode} ({c.goal})
                  </span>
                  <Flex>
                    {c.imagesIds.map((i) => (
                      <ImageCard
                        cardId={i}
                        cardWidth={48}
                        key={i}
                      />
                    ))}
                  </Flex>
                </Flex>
              ))}
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Quartetos',
    dataIndex: ['challenges', 'quartetos'],
    key: 'quartetos',
    render: (entry: DailyEntry['challenges']['quartetos']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, setId, sets } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="SetId">{truncate(setId, { length: 9 })}</GameInfo>

          <GamePopover entry={entry}>
            <Flex gap={6}>
              {sets.map((s) => (
                <Flex
                  gap={6}
                  key={s.id}
                  vertical
                >
                  {s.itemsIds.map((i) => (
                    <Item
                      itemId={i}
                      key={i}
                      width={48}
                    />
                  ))}
                </Flex>
              ))}
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Vitral',
    dataIndex: ['challenges', 'vitral'],
    key: 'vitral',
    render: (entry: DailyEntry['challenges']['vitral']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, title, pieces, cardId, cardsIds = [] } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Title">{title}</GameInfo>
          <GameInfo label="Pieces">{pieces.length}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              style={{ maxWidth: '300px' }}
              wrap
            >
              {cardsIds.length > 0 ? (
                cardsIds.map((id) => (
                  <ImageCard
                    cardId={id}
                    cardWidth={75}
                    key={id}
                  />
                ))
              ) : (
                <ImageCard
                  cardId={cardId}
                  cardWidth={75}
                />
              )}
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Picaço',
    dataIndex: ['contributions', 'picaco'],
    key: 'picaco',
    render: (entry: DailyEntry['contributions']['picaco']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, cards } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Cards">{cards.length}</GameInfo>

          <GamePopover entry={entry}>
            <Flex
              gap={6}
              style={{ maxHeight: 500, overflowY: 'auto' }}
              vertical
            >
              {cards.map((card: ArteRuimCardData, index: number) => (
                <span key={`${card.id}-${index}`}>{card.text}</span>
              ))}
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
  {
    title: 'Tá Na Cara',
    dataIndex: ['contributions', 'ta-na-cara'],
    key: 'ta-na-cara',
    render: (entry: DailyEntry['contributions']['ta-na-cara']) => {
      if (!entry) {
        return (
          <Alert
            title="No entry"
            type="error"
          />
        );
      }

      const { number, suspectsIds, testimonies } = entry;

      return (
        <EntryCell>
          <GameNumber>{number}</GameNumber>

          <GameInfo label="Suspects">{suspectsIds?.length}</GameInfo>
          <GameInfo label="Questions">{testimonies.length}</GameInfo>

          <GamePopover entry={entry}>
            <Flex vertical>
              <Space
                orientation="vertical"
                style={{ maxHeight: 100, overflowY: 'auto' }}
              >
                {testimonies.map((question) => (
                  <Flex
                    key={question.testimonyId}
                    vertical
                  >
                    <span>
                      {question.question} ({question.testimonyId})
                    </span>
                    <Flex>
                      {question.suspectsIds?.map((suspectId) => (
                        <ImageCard
                          cardId={suspectId}
                          cardWidth={48}
                          key={suspectId}
                        />
                      ))}
                    </Flex>
                  </Flex>
                ))}
              </Space>
              <Space
                style={{ maxHeight: 200, maxWidth: '500px', overflowY: 'auto' }}
                wrap
              >
                {suspectsIds?.map((suspectId) => (
                  <ImageCard
                    cardId={suspectId}
                    cardWidth={48}
                    key={suspectId}
                  />
                ))}
              </Space>
            </Flex>
          </GamePopover>
        </EntryCell>
      );
    },
  },
];
