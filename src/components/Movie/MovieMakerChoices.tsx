import { SuspectImageCard } from '@components/Suspects/SuspectImageCard';
import { Button, Card, Checkbox, Col, Flex, Row, Steps, Tag, Typography } from 'antd';
import { useState } from 'react';
import type { MovieActor } from './generateFeatureFilm';
import type { GuidedDraft } from './guidedMovieMaker';

type MovieMakerChoicesProps = {
  /** Frozen production settings and current offered choices. */
  draft: GuidedDraft;
  /** Accepts an offered option and advances the production. */
  onChoose: (optionId: string) => void;
  /** Confirms any subset of the three offered features, including none. */
  onFeaturesChoose: (featureIds: string[]) => void;
  /** Cancels this run without changing the previous generated result. */
  onCancel: () => void;
  /** Blocks choices while page resources are unavailable. */
  disabled: boolean;
};
type ChoiceDisplay = {
  id: string;
  title: string;
  description?: string;
  actor?: MovieActor;
};

export function MovieMakerChoices({
  draft,
  onChoose,
  onFeaturesChoose,
  onCancel,
  disabled,
}: MovieMakerChoicesProps) {
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const { language } = draft;
  const current = ['genre', 'subgenre', 'features', 'cast', 'title'].indexOf(draft.step);
  const roleId = draft.step === 'cast' ? draft.roleIds[Object.keys(draft.chosen).length] : undefined;
  const title = roleId
    ? `Choose suspect for ${draft.database.genresData.roles[roleId].title[language]}`
    : draft.step === 'genre'
      ? 'Choose genre'
      : draft.step === 'subgenre'
        ? 'Choose subgenre'
        : draft.step === 'title'
          ? 'Choose title'
          : 'Choose features';
  const options: ChoiceDisplay[] =
    draft.step === 'features'
      ? []
      : draft.step === 'cast'
        ? draft.options.map((actor) => ({ id: actor.id, title: actor.name[language], actor }))
        : draft.step === 'title'
          ? draft.options.map((title) => ({ id: title, title }))
          : draft.options.map((option) => ({
              id: option.id,
              title: option.name[language],
              description: option.description[language],
            }));
  return (
    <Card
      aria-label="Guided production choices"
      extra={<Button onClick={onCancel}>Cancel guided choices</Button>}
      role="region"
      styles={{ header: { flexWrap: 'wrap', gap: 8, paddingBlock: 12 }, title: { whiteSpace: 'normal' } }}
      title={title}
    >
      <Steps
        current={current}
        ellipsis={false}
        items={[
          {
            title: 'Genre',
            content: draft.step !== 'genre' ? draft.genre.name[language] : undefined,
          },
          {
            title: 'Subgenre',
            content: 'subGenre' in draft ? draft.subGenre.name[language] : undefined,
          },
          {
            title: 'Features',
            content:
              'features' in draft
                ? draft.features.length
                  ? draft.features.map((feature) => feature.name[language]).join(' + ')
                  : 'No additional features'
                : undefined,
          },
          {
            title: 'Cast',
            content:
              'chosen' in draft && Object.keys(draft.chosen).length > 0 ? (
                <Flex
                  gap={4}
                  vertical
                >
                  {Object.entries(draft.chosen).map(([id, actor]) => (
                    <Typography.Text key={id}>
                      {draft.database.genresData.roles[id].title[language]}: {actor.name[language]}
                    </Typography.Text>
                  ))}
                </Flex>
              ) : undefined,
          },
          { title: 'Title' },
        ]}
        size="small"
      />
      <Typography.Paragraph
        style={{ marginTop: 16 }}
        type="secondary"
      >
        {draft.step === 'cast'
          ? `Character ${Object.keys(draft.chosen).length + 1} of ${draft.roleIds.length}. Facts and personalities will be randomized after the final title choice.`
          : draft.step === 'features'
            ? 'Select any of the three features, or leave all unchecked, then continue.'
            : draft.step === 'title'
              ? 'Choose one of three titles to finish your production.'
              : 'Choose one of three options. Earlier choices stay fixed.'}{' '}
        The previous production stays unchanged until all choices are complete.
      </Typography.Paragraph>
      {draft.step === 'features' ? (
        <Flex
          gap={16}
          vertical
        >
          <Checkbox.Group<string>
            disabled={disabled}
            onChange={setSelectedFeatures}
            value={selectedFeatures}
          >
            <Flex
              gap={12}
              vertical
            >
              {draft.options.map((feature) => (
                <Checkbox
                  key={feature.id}
                  value={feature.id}
                >
                  {feature.name[language]}
                </Checkbox>
              ))}
            </Flex>
          </Checkbox.Group>
          <Button
            disabled={disabled}
            onClick={() => onFeaturesChoose(selectedFeatures)}
            type="primary"
          >
            Continue to cast
          </Button>
        </Flex>
      ) : (
        <Row gutter={[16, 16]}>
          {options.map((option) => (
            <Col
              key={option.id}
              md={draft.step === 'cast' ? 12 : 8}
              xs={24}
            >
              <Card style={{ height: '100%' }}>
                <Flex
                  gap={12}
                  vertical
                >
                  {option.actor && (
                    <SuspectImageCard
                      cardId={option.actor.id}
                      cardWidth={120}
                      preview={false}
                      variant="gb"
                    />
                  )}
                  <Typography.Text strong>{option.title}</Typography.Text>
                  {option.actor && (
                    <div>
                      <Tag>{option.actor.id}</Tag>
                      <Tag>{option.actor.deck}</Tag>
                    </div>
                  )}
                  {option.description && <Typography.Paragraph>{option.description}</Typography.Paragraph>}
                  <Button
                    aria-label={option.actor ? `Choose actor ${option.id}` : `Choose ${option.title}`}
                    disabled={disabled}
                    onClick={() => onChoose(option.id)}
                    type="primary"
                  >
                    Choose
                  </Button>
                </Flex>
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </Card>
  );
}
