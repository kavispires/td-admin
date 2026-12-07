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
import { countBy, groupBy, orderBy, random, sample, sampleSize, shuffle, sumBy, uniq, uniqBy } from 'lodash';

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
  characterDescription?: string;
};

export type ShowEpisodes = 6 | 8 | 10;
export type StoryObject = {
  item: ItemData;
  purpose: 'story' | 'climax' | 'red-herring';
};

export type FeatureFilm = {
  movieTitle: string;
  type: 'movie' | 'show';
  genre: MovieGenres['genres'][string];
  subGenre: MovieGenres['subGenres'][string];
  castingRoles: FeatureFilmRole[];
  features: MovieGenres['features'][string][];
  rating: number;
  props: StoryObject[];
  episodes?: ShowEpisodes;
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

export type ProductionChoices = {
  movieTitle: string;
  genreId: string;
  subGenreId: string;
  featureIds: string[];
  roleIds: string[];
  actorIds: Dictionary<string>;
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

type MovieRole = MovieGenres['roles'][string];

function isSexualizedRole(role: MovieRole) {
  return (
    ['eye-candy', 'sex-symbol', 'seducer', 'seductress'].includes(role.id) ||
    ['sexual', 'sexualized'].includes(role.type)
  );
}

function isRomanticRole(role: MovieRole) {
  return (
    ['love-interest', 'romantic-interest', 'romantic-partner'].includes(role.id) ||
    ['love', 'romantic'].includes(role.type)
  );
}

function isAdultActor(actor: MovieActor) {
  return actor.deck === 'adult' && Number.parseInt(actor.age, 10) >= 18;
}

export function formatStoryObjectPurpose(purpose: StoryObject['purpose'], language: Language) {
  const labels = {
    story: { pt: 'História principal', en: 'Overall story' },
    climax: { pt: 'Chave do clímax', en: 'Climax key' },
    'red-herring': { pt: 'Pista falsa', en: 'Red herring' },
  };
  return labels[purpose][language];
}

export function getProductionRoleIds(
  type: FeatureFilm['type'],
  genres: MovieGenres,
  genre: FeatureFilm['genre'],
  subGenre: FeatureFilm['subGenre'],
) {
  const required = uniq([...genre.rolesIds, ...subGenre.rolesIds]);
  if (required.some((id) => !genres.roles[id])) {
    throw new Error('A selected genre references an unavailable character role.');
  }
  if (
    required.some((id) => isRomanticRole(genres.roles[id]) || isSexualizedRole(genres.roles[id])) &&
    !required.includes('protagonist')
  ) {
    if (!genres.roles.protagonist) throw new Error('Romantic roles require an available protagonist role.');
    required.unshift('protagonist');
  }
  const count = type === 'show' ? 10 : 5;
  const roleIds = [
    ...required,
    ...sampleSize(
      Object.keys(genres.roles).filter((id) => !required.includes(id)),
      Math.max(0, count - required.length),
    ),
  ];
  if (
    roleIds.some((id) => isRomanticRole(genres.roles[id]) || isSexualizedRole(genres.roles[id])) &&
    !roleIds.includes('protagonist')
  ) {
    if (!genres.roles.protagonist) throw new Error('Romantic roles require an available protagonist role.');
    roleIds.unshift('protagonist');
  }
  if (roleIds.length < count) throw new Error(`Not enough unique character roles: need at least ${count}.`);
  return orderBy(
    roleIds,
    (id) =>
      id === 'protagonist'
        ? 0
        : isSexualizedRole(genres.roles[id])
          ? 1
          : isRomanticRole(genres.roles[id])
            ? 2
            : 3,
    'asc',
  );
}

/**
 * Reserves deck-compatible partners before unconstrained cast members.
 * Protagonist candidates must leave enough same-deck actors for every related role.
 */
export function getCastingCandidates(
  roleId: string,
  roleIds: string[],
  roles: MovieGenres['roles'],
  suspects: Dictionary<MovieActor>,
  chosen: Dictionary<MovieActor>,
  minimumOptions = 1,
) {
  const used = new Set(Object.values(chosen).map((actor) => actor.id));
  const available = uniqBy(Object.values(suspects), 'id').filter((actor) => !used.has(actor.id));
  const role = roles[roleId];
  if (!role) throw new Error(`Unavailable character role: ${roleId}.`);
  if (available.length < roleIds.length - Object.keys(chosen).length + minimumOptions - 1) return [];
  const relatedCount = roleIds.filter(
    (id) => isRomanticRole(roles[id]) || isSexualizedRole(roles[id]),
  ).length;
  const sexualizedCount = roleIds.filter((id) => isSexualizedRole(roles[id])).length;
  const deckCounts = countBy(available, 'deck');
  const adultCounts = countBy(available.filter(isAdultActor), 'deck');
  if (roleId === 'protagonist') {
    return available.filter(
      (actor) =>
        (!sexualizedCount || isAdultActor(actor)) &&
        (!relatedCount || deckCounts[actor.deck] >= relatedCount + minimumOptions) &&
        (!sexualizedCount || adultCounts[actor.deck] >= sexualizedCount + minimumOptions),
    );
  }
  if (isRomanticRole(role) || isSexualizedRole(role)) {
    const protagonist = chosen.protagonist;
    return available.filter(
      (actor) =>
        protagonist && actor.deck === protagonist.deck && (!isSexualizedRole(role) || isAdultActor(actor)),
    );
  }
  return available;
}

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
  episodes: ShowEpisodes = 8,
  choices?: ProductionChoices,
): FeatureFilm {
  const prefixes = Object.values(db.movies).filter((movie) => movie.prefix.trim());
  const suffixes = Object.values(db.movies).filter((movie) => movie.suffix.trim());
  const prefix = sample(prefixes);
  const suffix = sample(suffixes);
  const genre = choices ? db.genresData.genres[choices.genreId] : sample(Object.values(db.genresData.genres));
  const subGenre = choices
    ? db.genresData.subGenres[choices.subGenreId]
    : sample(Object.values(db.genresData.subGenres));
  if (!prefix || !suffix || !genre || !subGenre) {
    throw new Error('Movie titles, genres, and subgenres are required to generate a production.');
  }
  if (
    choices &&
    !prefixes.some((entry) =>
      suffixes.some((ending) => `${entry.prefix.trim()} ${ending.suffix.trim()}` === choices.movieTitle),
    )
  ) {
    throw new Error('The selected title is not available from the movie title resource.');
  }

  const roleIds = choices ? choices.roleIds : getProductionRoleIds(type, db.genresData, genre, subGenre);
  if (
    choices &&
    (new Set(roleIds).size !== roleIds.length ||
      roleIds.some((id) => !db.genresData.roles[id]) ||
      [...genre.rolesIds, ...subGenre.rolesIds].some((id) => !roleIds.includes(id)) ||
      roleIds.length < (type === 'show' ? 10 : 5))
  )
    throw new Error('The selected cast does not include all required unique roles.');
  if (
    choices &&
    (new Set(choices.featureIds).size !== choices.featureIds.length ||
      choices.featureIds.some((id) => !db.genresData.features[id]))
  ) {
    throw new Error('The selected feature bundle contains unavailable or repeated features.');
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
  const propsCount = 3;
  const items = uniqBy(Object.values(db.items), 'id');
  if (items.length < propsCount) throw new Error(`Not enough unique key objects: need ${propsCount}.`);

  const chosen: Dictionary<MovieActor> = {};
  for (const roleId of roleIds) {
    const candidates = getCastingCandidates(roleId, roleIds, db.genresData.roles, db.suspects, chosen);
    const actor = choices
      ? candidates.find((candidate) => candidate.id === choices.actorIds[roleId])
      : sample(candidates);
    if (!actor)
      throw new Error(
        `No compatible suspect is available for ${db.genresData.roles[roleId].title[language]}.`,
      );
    chosen[roleId] = actor;
  }
  const cast = roleIds.map((id) => chosen[id]);
  const remainingStatements = shuffle(uniqueStatements);
  const facts: Dictionary<TestimonyStatementCardData> = {};
  for (const actor of orderBy(cast, (entry) => (isAdultActor(entry) ? 1 : 0), 'asc')) {
    const index = remainingStatements.findIndex((statement) => isAdultActor(actor) || !statement.nsfw);
    if (index < 0)
      throw new Error('Not enough age-appropriate unique testimony facts for the selected cast.');
    facts[actor.id] = remainingStatements.splice(index, 1)[0];
  }
  const personalities = allocateArchetypes(archetypes, count);
  const castingRoles = roleIds.map((roleId, index): FeatureFilmRole => {
    const role = db.genresData.roles[roleId];
    const actor = cast[index];
    const statement = facts[actor.id];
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
      characterDescription: db.suspectsExtended[actor.id]?.description?.trim(),
      persona: actor.persona,
      fact: { testimonyId: statement.id, statement: statement.statement.trim(), answer, probable: !defined },
      personality,
    };
  });
  const movieTitle = choices ? choices.movieTitle : `${prefix.prefix} ${suffix.suffix}`;
  const features = choices
    ? choices.featureIds.map((id) => db.genresData.features[id])
    : sampleSize(Object.values(db.genresData.features), random(0, 2));
  const purposes: StoryObject['purpose'][] = ['story', 'climax', 'red-herring'];
  const props = sampleSize(items, propsCount).map((item, index) => ({ item, purpose: purposes[index] }));
  const rating = genre.rating + subGenre.rating + sumBy(features, 'rating');
  const castPrompt = castingRoles
    .map((role) => {
      const extended = db.suspectsExtended[role.actor.id];
      const demographics = [extended?.ethnicity || role.actor.race, role.actor.age, role.actor.gender]
        .filter(Boolean)
        .join(', ');
      return [
        `- **${role.actor.name[language]}**${demographics ? ` [${demographics}]` : ''} (${role.title[language]}): ${role.description[language]}`,
        ...(role.characterDescription
          ? [`  ${language === 'pt' ? 'Descrição' : 'Description'}: ${role.characterDescription}`]
          : []),
        ...(role.persona?.[language]
          ? [`  ${language === 'pt' ? 'Persona provável' : 'Likely persona'}: ${role.persona[language]}`]
          : []),
        `  ${language === 'pt' ? 'Fato' : 'Fact'}: "${role.fact.statement}" — ${formatCharacterFact(role.fact, language)}.`,
        `  ${language === 'pt' ? 'Personalidade' : 'Personality'}:`,
        ...role.personality.map(({ archetype, polarity }) => {
          const aspect = archetype[polarity];
          return `  - ${archetype.name}: ${aspect.aspect}. ${aspect.description}`;
        }),
      ].join('\n');
    })
    .join('\n');
  const prompt = [
    language === 'pt'
      ? `Você é um roteirista premiado. Crie um outline detalhado para ${type === 'show' ? `uma série de TV com ${episodes} episódios` : 'um filme'}.`
      : `You are an award-winning screenwriter. Create a detailed outline for a ${type === 'show' ? `${episodes}-episode TV show` : 'feature film'}.`,
    `${language === 'pt' ? 'Título' : 'Title'}: "${movieTitle}"`,
    `${language === 'pt' ? 'Gênero' : 'Genre'}: ${genre.name[language]} / ${subGenre.name[language]}`,
    `${language === 'pt' ? 'Características' : 'Features'}: ${features.map((feature) => feature.name[language]).join(', ') || (language === 'pt' ? 'Nenhuma' : 'None')}`,
    '',
    language === 'pt'
      ? '**ITENS (Introduza-os gradualmente):**'
      : '**MANDATORY PROPS (Introduce gradually):**',
    ...props.map(
      ({ item, purpose }) => `- ${formatStoryObjectPurpose(purpose, language)}: ${item.name[language]}`,
    ),
    language === 'pt'
      ? 'Use o primeiro objeto na história principal, o segundo como chave do clímax e o terceiro como pista falsa que desvia a atenção.'
      : 'Use the first object in the overall story, the second as the key to the climax, and the third as a misleading red herring.',
    '',
    language === 'pt' ? '**ELENCO (Introduza-os gradualmente):**' : '**CAST (Introduce gradually):**',
    language === 'pt'
      ? 'Fatos: Sim significa que a afirmação se aplica; Não significa que não se aplica. Provavelmente indica uma suposição ficcional, não uma resposta definida. Respeite os aspectos de cada personalidade.'
      : 'Facts are in Portuguese: Yes means the statement applies; No means it does not apply. Probably marks a fictional assumption, not a defined answer. Respect each personality’s selected aspects.',
    castPrompt,
    '',
    type === 'show'
      ? language === 'pt'
        ? `**ESTRUTURA:** ${episodes} episódios com introdução gradual.`
        : `**STRUCTURE:** ${episodes} episodes with gradual introduction.`
      : language === 'pt'
        ? '**ESTRUTURA:** Três atos (Início, Meio, Fim).'
        : '**STRUCTURE:** Three acts (Beginning, Middle, End).',
  ].join('\n');
  return {
    movieTitle,
    type,
    genre,
    subGenre,
    features,
    rating,
    props,
    castingRoles,
    prompt,
    episodes: type === 'show' ? episodes : undefined,
  };
}
