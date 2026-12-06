import type { TestimonyAnswers } from '@components/Testimonies/hooks/useTestimoniesResource';
import { calculateSuspectAnswersData } from '@components/Testimonies/utils';
import type {
  CharacterArchetypeData,
  ItemData,
  MovieCardData,
  MovieGenres,
  SuspectCardData,
  SuspectExtendedInfoData,
  TestimonyStatementCardData,
} from '@types';
import { groupBy, orderBy, random, sample, sampleSize, shuffle, sumBy, uniq, uniqBy } from 'lodash';

export type CharacterFact = {
  testimonyId: string;
  statement: string;
  answer: 'yes' | 'no';
  probable: boolean;
};

export type CharacterPersonality = {
  archetype: CharacterArchetypeData;
  polarity: 'positive' | 'negative';
};

export type MovieActor = Omit<SuspectCardData, 'persona'> & {
  /** Some published suspects have no persona description. */
  persona?: DualLanguageValue;
};

export type FeatureFilmRole = {
  actor: MovieActor;
  fact: CharacterFact;
  personality: CharacterPersonality[];
  persona?: DualLanguageValue;
  id: string;
  title: DualLanguageValue;
  description: DualLanguageValue;
};

export type FeatureFilm = {
  movieTitle: string;
  type: 'movie' | 'show';
  genre: MovieGenres['genres'][string];
  subGenre: MovieGenres['subGenres'][string];
  castingRoles: FeatureFilmRole[];
  features: MovieGenres['features'][string][];
  rating: number;
  props: ItemData[];
  prompt: string;
};

export type FeatureFilmDatabase = {
  movies: Dictionary<MovieCardData>;
  genresData: MovieGenres;
  suspects: Dictionary<MovieActor>;
  suspectsExtended: Dictionary<SuspectExtendedInfoData>;
  testimonies: Dictionary<TestimonyStatementCardData>;
  testimonyAnswers: Dictionary<TestimonyAnswers>;
  archetypes: Dictionary<CharacterArchetypeData>;
  items: Dictionary<ItemData>;
};

const POSITIVE_ROLES = [
  'protagonist',
  'sidekick',
  'mentor',
  'love-interest',
  'ally',
  'best-friend',
  'partner',
  'expert',
];
const NEGATIVE_ROLES = ['antagonist', 'villain', 'henchman', 'mastermind', 'rival'];

/**
 * Draws from the largest remaining groups so early choices cannot strand later characters.
 * Each group can supply at most one archetype per character, regardless of its size.
 */
function allocateArchetypes(archetypes: CharacterArchetypeData[], count: number) {
  const groups = Object.values(groupBy(archetypes, 'group')).map((group) => shuffle(group));
  if (sumBy(groups, (group) => Math.min(group.length, count)) < count * 3) {
    throw new Error(
      `Not enough distinct archetype groups to give ${count} characters three different groups each.`,
    );
  }
  return Array.from({ length: count }, () =>
    orderBy(shuffle(groups), (group) => group.length, 'desc')
      .slice(0, 3)
      .map((group) => {
        const archetype = group.pop();
        if (!archetype) throw new Error('Unable to allocate three distinct archetype groups per character.');
        return archetype;
      }),
  );
}

export function formatCharacterFact(fact: CharacterFact, language: Language) {
  const answer =
    language === 'pt' ? (fact.answer === 'yes' ? 'Sim' : 'Não') : fact.answer === 'yes' ? 'Yes' : 'No';
  return `${fact.probable ? (language === 'pt' ? 'Provavelmente ' : 'Probably ') : ''}${answer}`;
}

/**
 * Allocates unique actors, testimony facts, and archetypes for a whole production.
 * Unresolved testimony answers become explicitly qualified fictional assumptions.
 */
export function generateFeatureFilm(
  type: 'movie' | 'show',
  language: Language,
  db: FeatureFilmDatabase,
): FeatureFilm {
  const prefix = sample(Object.values(db.movies).filter((movie) => movie.prefix.trim()));
  const suffix = sample(Object.values(db.movies).filter((movie) => movie.suffix.trim()));
  const genre = sample(Object.values(db.genresData.genres));
  const subGenre = sample(Object.values(db.genresData.subGenres));
  if (!prefix || !suffix || !genre || !subGenre) {
    throw new Error('Movie titles, genres, and subgenres are required to generate a production.');
  }

  const requiredRoleIds = uniq([...genre.rolesIds, ...subGenre.rolesIds]);
  if (requiredRoleIds.some((id) => !db.genresData.roles[id])) {
    throw new Error('A selected genre references an unavailable character role.');
  }
  const targetCount = type === 'show' ? 10 : 5;
  const roleIds = [
    ...requiredRoleIds,
    ...sampleSize(
      Object.keys(db.genresData.roles).filter((id) => !requiredRoleIds.includes(id)),
      Math.max(0, targetCount - requiredRoleIds.length),
    ),
  ];
  if (roleIds.length < targetCount) {
    throw new Error(`Not enough unique character roles: need at least ${targetCount}.`);
  }
  const count = roleIds.length;
  const actors = uniqBy(Object.values(db.suspects), 'id');
  const statements = uniqBy(
    Object.values(db.testimonies).filter((statement) => !statement.deprecated && statement.statement.trim()),
    (statement) => statement.statement.trim().replace(/\s+/g, ' ').toLowerCase(),
  );
  const uniqueStatements = uniqBy(statements, 'id');
  const archetypes = uniqBy(Object.values(db.archetypes), 'id');
  if (actors.length < count) throw new Error(`Not enough unique actors: need ${count}.`);
  if (uniqueStatements.length < count) throw new Error(`Not enough unique testimony facts: need ${count}.`);
  if (archetypes.length < count * 3) {
    throw new Error(`Not enough unique archetypes: need ${count * 3} for ${count} characters.`);
  }
  const propsCount = type === 'show' ? 6 : 2;
  const items = uniqBy(Object.values(db.items), 'id');
  if (items.length < propsCount) throw new Error(`Not enough unique key objects: need ${propsCount}.`);

  const cast = sampleSize(actors, count);
  const facts = sampleSize(uniqueStatements, count);
  const personalities = allocateArchetypes(archetypes, count);
  const castingRoles = roleIds.map((roleId, index): FeatureFilmRole => {
    const role = db.genresData.roles[roleId];
    const actor = cast[index];
    const statement = facts[index];
    const { enoughData, projection } = calculateSuspectAnswersData(
      actor.id,
      statement.id,
      db.testimonyAnswers[statement.id] ?? {},
    );
    const defined = enoughData && projection !== null;
    const answer = defined ? (projection === '👍' ? 'yes' : 'no') : random(0, 1) ? 'yes' : 'no';
    const positiveCount = POSITIVE_ROLES.includes(roleId)
      ? 2
      : NEGATIVE_ROLES.includes(roleId)
        ? 1
        : random(1, 2);
    const personality = shuffle(
      personalities[index].map(
        (archetype, position): CharacterPersonality => ({
          archetype,
          polarity: position < positiveCount ? 'positive' : 'negative',
        }),
      ),
    );
    return {
      actor,
      id: role.id,
      title: role.title,
      description: role.description,
      persona: actor.persona,
      fact: { testimonyId: statement.id, statement: statement.statement.trim(), answer, probable: !defined },
      personality,
    };
  });
  const movieTitle = `${prefix.prefix} ${suffix.suffix}`;
  const features = sampleSize(Object.values(db.genresData.features), random(0, 2));
  const props = sampleSize(items, propsCount);
  const rating = genre.rating + subGenre.rating + sumBy(features, 'rating');
  const castPrompt = castingRoles
    .map((role) => {
      const extended = db.suspectsExtended[role.actor.id];
      const demographics = [extended?.ethnicity || role.actor.race, role.actor.age, role.actor.gender]
        .filter(Boolean)
        .join(', ');
      return [
        `- **${role.actor.name[language]}**${demographics ? ` [${demographics}]` : ''} (${role.title[language]}): ${role.description[language]}`,
        ...(role.persona?.[language] ? [`  Persona: ${role.persona[language]}`] : []),
        `  ${language === 'pt' ? 'Fato' : 'Fact'}: "${role.fact.statement}" — ${formatCharacterFact(role.fact, language)}.`,
        `  ${language === 'pt' ? 'Personalidade' : 'Personality'}:`,
        ...role.personality.map(({ archetype, polarity }) => {
          const aspect = archetype[polarity];
          const label =
            language === 'pt'
              ? polarity === 'positive'
                ? 'Positivo'
                : 'Negativo'
              : polarity === 'positive'
                ? 'Positive'
                : 'Negative';
          return `  - ${archetype.name} (${label}): ${aspect.aspect}. ${aspect.description}`;
        }),
      ].join('\n');
    })
    .join('\n');
  const prompt = [
    language === 'pt'
      ? `Você é um roteirista premiado. Crie um outline detalhado para ${type === 'show' ? 'uma série de TV com 8 episódios' : 'um filme'}.`
      : `You are an award-winning screenwriter. Create a detailed outline for a ${type === 'show' ? '8-episode TV show' : 'feature film'}.`,
    `${language === 'pt' ? 'Título' : 'Title'}: "${movieTitle}"`,
    `${language === 'pt' ? 'Gênero' : 'Genre'}: ${genre.name[language]} / ${subGenre.name[language]}`,
    `${language === 'pt' ? 'Características' : 'Features'}: ${features.map((feature) => feature.name[language]).join(', ') || (language === 'pt' ? 'Nenhuma' : 'None')}`,
    '',
    language === 'pt'
      ? '**ITENS (Introduza-os gradualmente):**'
      : '**MANDATORY PROPS (Introduce gradually):**',
    ...props.map((item) => `- ${item.name[language]}`),
    '',
    language === 'pt' ? '**ELENCO (Introduza-os gradualmente):**' : '**CAST (Introduce gradually):**',
    language === 'pt'
      ? 'Fatos: Sim significa que a afirmação se aplica; Não significa que não se aplica. Provavelmente indica uma suposição ficcional, não uma resposta definida. Respeite os aspectos positivos e negativos de cada personalidade.'
      : 'Facts are in Portuguese: Yes means the statement applies; No means it does not apply. Probably marks a fictional assumption, not a defined answer. Respect each personality’s positive and negative aspects.',
    castPrompt,
    '',
    type === 'show'
      ? language === 'pt'
        ? '**ESTRUTURA:** 8 episódios com introdução gradual.'
        : '**STRUCTURE:** 8 episodes with gradual introduction.'
      : language === 'pt'
        ? '**ESTRUTURA:** Três atos (Início, Meio, Fim).'
        : '**STRUCTURE:** Three acts (Beginning, Middle, End).',
  ].join('\n');
  return { movieTitle, type, genre, subGenre, features, rating, props, castingRoles, prompt };
}
