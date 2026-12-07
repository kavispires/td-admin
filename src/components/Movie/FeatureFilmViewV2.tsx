import { CopyToClipboardButton } from '@components/CopyToClipboardButton';
import { DECK_OPTIONS } from '@components/Suspects/options';
import { Alert, Button, Card, Col, Empty, Flex, Input, Row, Segmented, Select, Tag, Typography } from 'antd';
import { pickBy } from 'lodash';
import { useId, useMemo, useState } from 'react';
import { ActorRole } from './ActorRole';
import {
  type FeatureFilm,
  type FeatureFilmDatabase,
  formatStoryObjectPurpose,
  generateFeatureFilm,
  type ShowEpisodes,
} from './generateFeatureFilm';
import {
  chooseGuidedFeatures,
  chooseGuidedOption,
  type GuidedDraft,
  startGuidedProduction,
} from './guidedMovieMaker';
import { MovieMakerChoices } from './MovieMakerChoices';

type FeatureFilmViewProps = {
  /** Whether resources for the selected generation language are ready. */
  canGenerate?: boolean;
  /** Published ingredients for a production, including decoded testimony answers. */
  database: FeatureFilmDatabase;
  /** Language for story metadata, prompt instructions, and labels. */
  language: Language;
  /** Changes the language without changing an existing generated production. */
  onLanguageChange: (language: Language) => void;
};

export function FeatureFilmViewV2({
  database,
  language,
  onLanguageChange,
  canGenerate = true,
}: FeatureFilmViewProps) {
  const castingDecksId = useId();
  const [result, setResult] = useState<{ film: FeatureFilm; language: Language } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedDecks, setSelectedDecks] = useState(() => DECK_OPTIONS.map(({ value }) => value));
  const [episodes, setEpisodes] = useState<ShowEpisodes>(8);
  const [mode, setMode] = useState<'complete' | 'guided'>('complete');
  const [draft, setDraft] = useState<GuidedDraft | null>(null);
  const castingPool = useMemo(
    () => pickBy(database.suspects, (actor) => selectedDecks.includes(actor.deck)),
    [database.suspects, selectedDecks],
  );
  const create = (type: 'movie' | 'show') => {
    try {
      const source = { ...database, suspects: castingPool };
      if (mode === 'guided') {
        setDraft(startGuidedProduction(type, language, source, episodes));
      } else {
        const film = generateFeatureFilm(type, language, source, episodes);
        setResult({ film, language });
      }
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to generate a production.');
    }
  };
  const choose = (optionId: string | string[]) => {
    if (!draft) return;
    try {
      const next = Array.isArray(optionId)
        ? chooseGuidedFeatures(draft, optionId)
        : chooseGuidedOption(draft, optionId);
      if (next.step === 'complete') {
        setResult({ film: next.film, language: next.language });
        setDraft(null);
      } else setDraft(next);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to advance guided choices.');
    }
  };
  const film = result?.film;
  const outputLanguage = result?.language ?? language;

  return (
    <Flex
      gap={24}
      style={{ minWidth: 0 }}
      vertical
    >
      <Card>
        <Flex
          align="center"
          gap={16}
          justify="space-between"
          wrap
        >
          <div>
            <Typography.Title
              level={2}
              style={{ marginTop: 0 }}
            >
              Movie Maker
            </Typography.Title>
            <Typography.Paragraph type="secondary">
              Build a movie or TV show brief with a cast, testimony-backed facts, and contrasting
              personalities. Copy the prompt to develop it into a story.
            </Typography.Paragraph>
          </div>
          <Segmented
            aria-label="Prompt language"
            disabled={!!draft}
            onChange={onLanguageChange}
            options={[
              { label: 'Português', value: 'pt' },
              { label: 'English', value: 'en' },
            ]}
            value={language}
          />
        </Flex>
        <Segmented<'complete' | 'guided'>
          aria-label="Generation mode"
          onChange={(value) => {
            setMode(value);
            setDraft(null);
            setError(null);
          }}
          options={[
            { label: 'Complete', value: 'complete' },
            { label: 'Choose step by step', value: 'guided' },
          ]}
          style={{ marginBottom: 16 }}
          value={mode}
        />
        <Flex
          align="center"
          gap={8}
          style={{ marginBottom: 16 }}
          wrap
        >
          <Typography.Text strong>TV show episodes</Typography.Text>
          <Segmented<ShowEpisodes>
            aria-label="TV show episodes"
            disabled={!!draft}
            onChange={setEpisodes}
            options={[6, 8, 10]}
            value={episodes}
          />
        </Flex>
        <Flex
          gap={8}
          style={{ width: 560, maxWidth: '100%', marginBottom: 16 }}
          vertical
        >
          <label htmlFor={castingDecksId}>
            <Typography.Text strong>Casting decks</Typography.Text>
          </label>
          <Select
            allowClear
            aria-label="Casting decks"
            disabled={!!draft}
            id={castingDecksId}
            mode="multiple"
            onChange={setSelectedDecks}
            options={DECK_OPTIONS.map((option) =>
              option.value === 'pet' ? { ...option, label: 'Animal' } : option,
            )}
            placeholder="Select decks for the next production"
            value={selectedDecks}
          />
          <Typography.Text type="secondary">
            {Object.keys(castingPool).length} eligible suspects. Applies to the next production only.
          </Typography.Text>
        </Flex>
        <Flex
          gap={12}
          wrap
        >
          <Button
            disabled={!canGenerate || !!draft}
            onClick={() => create('movie')}
            type="primary"
          >
            Create Feature Film
          </Button>
          <Button
            disabled={!canGenerate || !!draft}
            onClick={() => create('show')}
          >
            Create TV Show
          </Button>
        </Flex>
        <Typography.Paragraph
          style={{ marginBottom: 0, marginTop: 12 }}
          type="secondary"
        >
          Facts use Portuguese testimonies and published answers, not Firestore staging. Archetypes use the
          selected prompt language, with three different groups per character. Each generation is independent.
          {!canGenerate && ' Loading resources for the selected language...'}
        </Typography.Paragraph>
      </Card>
      {error && (
        <Alert
          description={error}
          showIcon
          title="Could not generate production"
          type="error"
        />
      )}
      {draft && (
        <MovieMakerChoices
          disabled={!canGenerate}
          draft={draft}
          onCancel={() => {
            setDraft(null);
            setError(null);
          }}
          onChoose={choose}
          onFeaturesChoose={choose}
        />
      )}
      {!film ? (
        <Empty description="Create a feature film or TV show to start your story brief." />
      ) : (
        <>
          <Card title={outputLanguage === 'pt' ? 'Resumo da produção' : 'Story brief'}>
            <Flex
              align="center"
              gap={12}
              wrap
            >
              <Typography.Title
                level={2}
                style={{ margin: 0 }}
              >
                {film.movieTitle}
              </Typography.Title>
              <Tag color="blue">
                {outputLanguage === 'pt'
                  ? film.type === 'movie'
                    ? 'Filme'
                    : `Série de TV · ${film.episodes} episódios`
                  : film.type === 'movie'
                    ? 'Feature film'
                    : `TV show · ${film.episodes} episodes`}
              </Tag>
              <Tag>
                {outputLanguage === 'pt' ? 'Pontuação' : 'Rating score'}: {film.rating}
              </Tag>
            </Flex>
            <Typography.Paragraph style={{ marginTop: 12 }}>
              {film.genre.name[outputLanguage]} / {film.subGenre.name[outputLanguage]}
            </Typography.Paragraph>
            <Typography.Paragraph type="secondary">
              {film.genre.description[outputLanguage]} {film.subGenre.description[outputLanguage]}
            </Typography.Paragraph>
            <Typography.Paragraph>
              {outputLanguage === 'pt'
                ? film.type === 'show'
                  ? `${film.episodes} episódios com introdução gradual.`
                  : 'Três atos: início, meio e fim.'
                : film.type === 'show'
                  ? `${film.episodes} episodes with gradual introduction.`
                  : 'Three acts: beginning, middle, and end.'}
            </Typography.Paragraph>
            <Flex
              gap={8}
              wrap
            >
              <Typography.Text strong>
                {outputLanguage === 'pt' ? 'Características:' : 'Features:'}
              </Typography.Text>
              {film.features.length ? (
                film.features.map((feature) => (
                  <Tag
                    color="purple"
                    key={feature.id}
                  >
                    {feature.name[outputLanguage]}
                  </Tag>
                ))
              ) : (
                <Typography.Text type="secondary">
                  {outputLanguage === 'pt' ? 'Nenhuma' : 'None'}
                </Typography.Text>
              )}
            </Flex>
            <Flex
              gap={8}
              style={{ marginTop: 12 }}
              wrap
            >
              <Typography.Text strong>
                {outputLanguage === 'pt' ? 'Objetos importantes:' : 'Key objects:'}
              </Typography.Text>
              {film.props.map(({ item, purpose }) => (
                <Tag
                  color="gold"
                  key={item.id}
                >
                  {formatStoryObjectPurpose(purpose, outputLanguage)}: {item.name[outputLanguage]}
                </Tag>
              ))}
            </Flex>
          </Card>
          <section aria-label="Cast">
            <Typography.Title level={3}>Cast · {film.castingRoles.length} characters</Typography.Title>
            <Row gutter={[16, 16]}>
              {film.castingRoles.map((role) => (
                <Col
                  key={role.id}
                  md={12}
                  style={{ minWidth: 0 }}
                  xl={8}
                  xs={24}
                  xxl={6}
                >
                  <ActorRole
                    language={outputLanguage}
                    role={role}
                  />
                </Col>
              ))}
            </Row>
          </section>
          <Card
            extra={
              <CopyToClipboardButton
                aria-label="Copy prompt"
                content={film.prompt}
                shape="default"
              >
                Copy prompt
              </CopyToClipboardButton>
            }
            title={outputLanguage === 'pt' ? 'Prompt para copiar' : 'Ready-to-copy prompt'}
          >
            <Input.TextArea
              aria-label="Generated prompt"
              autoSize={{ minRows: 12, maxRows: 24 }}
              readOnly
              value={film.prompt}
            />
          </Card>
        </>
      )}
    </Flex>
  );
}
