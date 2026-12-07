import { sampleSize, uniq, uniqBy } from 'lodash';
import {
  type FeatureFilm,
  type FeatureFilmDatabase,
  generateFeatureFilm,
  getCastingCandidates,
  getProductionRoleIds,
  type MovieActor,
  type ShowEpisodes,
} from './generateFeatureFilm';

type GuidedContext = {
  database: FeatureFilmDatabase;
  language: Language;
  type: FeatureFilm['type'];
  episodes: ShowEpisodes;
  titleOptions: string[];
};
type StorySelection = {
  genre: FeatureFilm['genre'];
  subGenre: FeatureFilm['subGenre'];
};
type CastSelection = StorySelection & {
  features: FeatureFilm['features'];
  roleIds: string[];
  chosen: Dictionary<MovieActor>;
};
export type GuidedDraft = GuidedContext &
  (
    | { step: 'genre'; options: FeatureFilm['genre'][] }
    | { step: 'subgenre'; genre: FeatureFilm['genre']; options: FeatureFilm['subGenre'][] }
    | (StorySelection & { step: 'features'; options: FeatureFilm['features'] })
    | (CastSelection & { step: 'cast'; options: MovieActor[] })
    | (CastSelection & { step: 'title'; options: string[] })
  );
type GuidedResult = { step: 'complete'; film: FeatureFilm; language: Language };

export function startGuidedProduction(
  type: FeatureFilm['type'],
  language: Language,
  database: FeatureFilmDatabase,
  episodes: ShowEpisodes,
): GuidedDraft {
  const options = sampleSize(uniqBy(Object.values(database.genresData.genres), 'id'), 3);
  if (options.length < 3) throw new Error('Guided mode needs at least three different genres.');
  const prefixes = uniq(
    Object.values(database.movies)
      .map((movie) => movie.prefix.trim())
      .filter(Boolean),
  );
  const suffixes = uniq(
    Object.values(database.movies)
      .map((movie) => movie.suffix.trim())
      .filter(Boolean),
  );
  const titleOptions = sampleSize(
    uniq(prefixes.flatMap((prefix) => suffixes.map((suffix) => `${prefix} ${suffix}`))),
    3,
  );
  if (titleOptions.length < 3) throw new Error('Guided mode needs at least three different movie titles.');
  return { type, language, database, episodes, titleOptions, step: 'genre', options };
}

function castStep(
  context: GuidedContext & StorySelection,
  features: FeatureFilm['features'],
  roleIds: string[],
  chosen: Dictionary<MovieActor>,
): GuidedDraft {
  const roleId = roleIds[Object.keys(chosen).length];
  if (!roleId) {
    return { ...context, step: 'title', features, roleIds, chosen, options: context.titleOptions };
  }
  const options = sampleSize(
    getCastingCandidates(
      roleId,
      roleIds,
      context.database.genresData.roles,
      context.database.suspects,
      chosen,
      2,
    ),
    2,
  );
  if (options.length < 2) {
    throw new Error(
      `Guided mode needs two compatible unused suspects for ${context.database.genresData.roles[roleId].title[context.language]}. Select more casting decks or restart.`,
    );
  }
  return { ...context, step: 'cast', features, roleIds, chosen, options };
}

/**
 * Advances one explicit choice without rerolling earlier selections.
 * Finalization uses the same generator and safety rules as complete random mode.
 */
export function chooseGuidedOption(draft: GuidedDraft, optionId: string): GuidedDraft | GuidedResult {
  if (draft.step === 'genre') {
    const genre = draft.options.find((option) => option.id === optionId);
    if (!genre) throw new Error('Choose one of the offered genres.');
    const options = sampleSize(uniqBy(Object.values(draft.database.genresData.subGenres), 'id'), 3);
    if (options.length < 3) throw new Error('Guided mode needs at least three different subgenres.');
    return { ...draft, step: 'subgenre', genre, options };
  }
  if (draft.step === 'subgenre') {
    const subGenre = draft.options.find((option) => option.id === optionId);
    if (!subGenre) throw new Error('Choose one of the offered subgenres.');
    const features = sampleSize(uniqBy(Object.values(draft.database.genresData.features), 'id'), 3);
    if (features.length < 3) throw new Error('Guided mode needs at least three different features.');
    return { ...draft, step: 'features', subGenre, options: features };
  }
  if (draft.step === 'features') {
    throw new Error('Select feature checkboxes and continue.');
  }
  if (draft.step === 'title') {
    if (!draft.options.includes(optionId)) throw new Error('Choose one of the offered titles.');
    const film = generateFeatureFilm(draft.type, draft.language, draft.database, draft.episodes, {
      movieTitle: optionId,
      genreId: draft.genre.id,
      subGenreId: draft.subGenre.id,
      featureIds: draft.features.map((feature) => feature.id),
      roleIds: draft.roleIds,
      actorIds: Object.fromEntries(Object.entries(draft.chosen).map(([id, actor]) => [id, actor.id])),
    });
    return { step: 'complete', film, language: draft.language };
  }
  const actor = draft.options.find((option) => option.id === optionId);
  if (!actor) throw new Error('Choose one of the offered suspects.');
  const roleId = draft.roleIds[Object.keys(draft.chosen).length];
  return castStep(draft, draft.features, draft.roleIds, { ...draft.chosen, [roleId]: actor });
}

export function chooseGuidedFeatures(draft: GuidedDraft, featureIds: string[]): GuidedDraft {
  if (draft.step !== 'features') throw new Error('Features can only be selected during the features step.');
  if (
    new Set(featureIds).size !== featureIds.length ||
    featureIds.some((id) => !draft.options.some((feature) => feature.id === id))
  ) {
    throw new Error('Select only the offered features without duplicates.');
  }
  const features = draft.options.filter((feature) => featureIds.includes(feature.id));
  const roleIds = getProductionRoleIds(draft.type, draft.database.genresData, draft.genre, draft.subGenre);
  return castStep(draft, features, roleIds, {});
}
