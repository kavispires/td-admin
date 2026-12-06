import { SuspectImageCard } from '@components/Suspects/SuspectImageCard';
import { Card, Divider, Flex, Tag, Typography } from 'antd';
import { type FeatureFilmRole, formatCharacterFact } from './generateFeatureFilm';

type ActorRoleProps = {
  /** Role, cast member, testimony fact, and selected personality aspects. */
  role: FeatureFilmRole;
  /** Language used for role metadata and fact labels. */
  language: Language;
};

export function ActorRole({ role, language }: ActorRoleProps) {
  const personas = [role.persona?.pt, role.persona?.en].filter((value) => value?.trim()).join(' / ');
  return (
    <Card
      style={{ height: '100%', minWidth: 0 }}
      styles={{ title: { whiteSpace: 'normal' } }}
      title={role.title[language]}
    >
      <Typography.Paragraph type="secondary">{role.description[language]}</Typography.Paragraph>
      <Flex
        align="start"
        gap={16}
        wrap
      >
        <SuspectImageCard
          cardId={role.actor.id}
          cardWidth={120}
          variant="gb"
        />
        <Flex
          gap={4}
          style={{ flex: '1 1 140px', minWidth: 0 }}
          vertical
        >
          <Typography.Text strong>{role.actor.name[language]}</Typography.Text>
          {role.persona?.[language] && (
            <Typography.Text type="secondary">{role.persona[language]}</Typography.Text>
          )}
          <Typography.Text>
            {role.actor.name.pt} / {role.actor.name.en}
          </Typography.Text>
          {personas && <Typography.Text type="secondary">{personas}</Typography.Text>}
          <Typography.Text type="secondary">
            {role.actor.gender} · {role.actor.age} · {role.actor.race}
          </Typography.Text>
          <Typography.Text type="secondary">
            {role.actor.build} · {role.actor.height}
          </Typography.Text>
          <div>
            <Tag>{role.actor.id}</Tag>
          </div>
        </Flex>
      </Flex>
      <Divider />
      {role.characterDescription && <Typography.Paragraph>{role.characterDescription}</Typography.Paragraph>}
      <Typography.Title level={5}>{language === 'pt' ? 'Fato' : 'Fact'}</Typography.Title>
      <Typography.Paragraph>{role.fact.statement}</Typography.Paragraph>
      <Tag color={role.fact.probable ? 'orange' : role.fact.answer === 'yes' ? 'green' : 'red'}>
        {formatCharacterFact(role.fact, language)}
      </Tag>
      <Typography.Paragraph
        style={{ marginTop: 8 }}
        type="secondary"
      >
        {language === 'pt'
          ? role.fact.probable
            ? 'Suposição ficcional · sem resposta definida'
            : 'Baseado nas respostas publicadas dos testemunhos'
          : role.fact.probable
            ? 'Fictional assumption · no defined answer'
            : 'Based on published testimony answers'}
      </Typography.Paragraph>
      <Typography.Title level={5}>{language === 'pt' ? 'Personalidade' : 'Personality'}</Typography.Title>
      <Flex
        gap={16}
        vertical
      >
        {role.personality.map(({ archetype, polarity }) => (
          <div key={archetype.id}>
            <Flex
              align="center"
              gap={4}
              wrap
            >
              <Typography.Text strong>{archetype.name}</Typography.Text>
              <Tag color={polarity === 'positive' ? 'green' : 'red'}>
                {language === 'pt'
                  ? polarity === 'positive'
                    ? 'Positivo'
                    : 'Negativo'
                  : polarity === 'positive'
                    ? 'Positive'
                    : 'Negative'}
              </Tag>
            </Flex>
            <Typography.Text>{archetype[polarity].aspect}</Typography.Text>
            <Typography.Paragraph
              style={{ marginBottom: 0 }}
              type="secondary"
            >
              {archetype[polarity].description}
            </Typography.Paragraph>
          </div>
        ))}
      </Flex>
    </Card>
  );
}
