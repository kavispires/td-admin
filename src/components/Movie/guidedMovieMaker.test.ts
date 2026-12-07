import { expect, it } from 'vitest';
import { chooseGuidedFeatures, chooseGuidedOption, startGuidedProduction } from './guidedMovieMaker';
import { makeGuidedMovieDatabase, makeMovieDatabase } from './movieMaker.test-utils';

it.each(['movie', 'show'] as const)(
  'offers stable three-option story choices and two actors per role for a %s',
  (type) => {
    const db = makeGuidedMovieDatabase();
    const genres = startGuidedProduction(type, 'en', db, 10);
    expect(genres.step).toBe('genre');
    if (genres.step !== 'genre') throw new Error('Expected genre step');
    expect(new Set(genres.options.map((option) => option.id)).size).toBe(3);
    const genre = genres.options[1];
    const subgenres = chooseGuidedOption(genres, genre.id);
    if (subgenres.step !== 'subgenre') throw new Error('Expected subgenre step');
    expect(new Set(subgenres.options.map((option) => option.id)).size).toBe(3);
    const subGenre = subgenres.options[2];
    const features = chooseGuidedOption(subgenres, subGenre.id);
    if (features.step !== 'features') throw new Error('Expected feature step');
    expect(new Set(features.options.map((option) => option.id)).size).toBe(3);
    const selectedFeatures = features.options;
    let next: ReturnType<typeof chooseGuidedOption> = chooseGuidedFeatures(
      features,
      selectedFeatures.map((feature) => feature.id),
    );
    const chosen: Dictionary<string> = {};
    while (next.step === 'cast') {
      const step = next;
      expect(step.options).toHaveLength(2);
      expect(new Set(step.options.map((actor) => actor.id)).size).toBe(2);
      expect(step.options.every((actor) => !Object.values(chosen).includes(actor.id))).toBe(true);
      const roleId = step.roleIds[Object.keys(step.chosen).length];
      chosen[roleId] = step.options[1].id;
      next = chooseGuidedOption(step, chosen[roleId]);
      expect(Object.keys(step.chosen).length).toBe(Object.keys(chosen).length - 1);
    }
    if (next.step !== 'title') throw new Error('Expected final title step');
    const titles = next;
    expect(new Set(titles.options).size).toBe(3);
    expect(titles.options).toEqual(genres.titleOptions);
    expect(Object.keys(titles.chosen)).toHaveLength(type === 'show' ? 10 : 5);
    expect(() => chooseGuidedOption(titles, 'not-offered')).toThrow('offered titles');
    const selectedTitle = titles.options[1];
    next = chooseGuidedOption(titles, selectedTitle);
    if (next.step !== 'complete') throw new Error('Expected completed production');
    expect(next.film.movieTitle).toBe(selectedTitle);
    expect(next.film.prompt).toContain(selectedTitle);
    expect(next.film.genre.id).toBe(genre.id);
    expect(next.film.subGenre.id).toBe(subGenre.id);
    expect(next.film.features.map((feature) => feature.id)).toEqual(
      selectedFeatures.map((feature) => feature.id),
    );
    expect(Object.fromEntries(next.film.castingRoles.map((role) => [role.id, role.actor.id]))).toEqual(
      chosen,
    );
    expect(next.film.castingRoles.every((role) => role.personality.length === 3 && !!role.fact)).toBe(true);
    expect(new Set(next.film.castingRoles.map((role) => role.fact.testimonyId)).size).toBe(
      next.film.castingRoles.length,
    );
    expect(
      new Set(next.film.castingRoles.flatMap((role) => role.personality.map((aspect) => aspect.archetype.id)))
        .size,
    ).toBe(next.film.castingRoles.length * 3);
    expect(next.film.props).toHaveLength(3);
    expect(next.film.episodes).toBe(type === 'show' ? 10 : undefined);
    expect(genres.step).toBe('genre');
  },
);

it('only offers same-deck romantic and adult-only sexualized options', () => {
  const db = makeGuidedMovieDatabase();
  db.genresData.roles['love-interest'] = {
    ...db.genresData.roles.sidekick,
    id: 'love-interest',
    type: 'love',
  };
  db.genresData.roles['eye-candy'] = { ...db.genresData.roles.sidekick, id: 'eye-candy', type: 'visual' };
  for (const genre of Object.values(db.genresData.genres)) {
    genre.rolesIds = ['protagonist', 'love-interest', 'eye-candy', 'mentor', 'rival'];
  }
  Object.values(db.suspects).forEach((actor, index) => {
    actor.deck = index < 6 ? 'adult' : 'kid';
  });
  const next = startGuidedProduction('movie', 'en', db, 8);
  if (next.step !== 'genre') throw new Error('Expected genre step');
  const sub = chooseGuidedOption(next, next.options[0].id);
  if (sub.step !== 'subgenre') throw new Error('Expected subgenre step');
  const features = chooseGuidedOption(sub, sub.options[0].id);
  if (features.step !== 'features') throw new Error('Expected feature step');
  let current: ReturnType<typeof chooseGuidedOption> = chooseGuidedFeatures(features, []);
  while (current.step === 'cast') {
    const roleId = current.roleIds[Object.keys(current.chosen).length];
    if (['protagonist', 'love-interest', 'eye-candy'].includes(roleId)) {
      expect(current.options.every((actor) => actor.deck === 'adult')).toBe(true);
    }
    current = chooseGuidedOption(current, current.options[0].id);
  }
  if (current.step !== 'title') throw new Error('Expected final title step');
  const complete = chooseGuidedOption(current, current.options[0]);
  if (complete.step !== 'complete') throw new Error('Expected completed production');
  expect(complete.film.features).toEqual([]);
});

it('rejects unavailable or insufficient options explicitly without mutating the draft', () => {
  expect(() => startGuidedProduction('movie', 'en', makeMovieDatabase(), 8)).toThrow(
    'three different genres',
  );
  const insufficientTitles = makeGuidedMovieDatabase();
  insufficientTitles.movies = makeMovieDatabase().movies;
  insufficientTitles.movies.duplicate = { id: 'duplicate', prefix: ' The ', suffix: 'Journey ' };
  expect(() => startGuidedProduction('movie', 'en', insufficientTitles, 8)).toThrow(
    'three different movie titles',
  );
  const db = makeGuidedMovieDatabase();
  const draft = startGuidedProduction('movie', 'en', db, 8);
  expect(() => chooseGuidedOption(draft, 'not-offered')).toThrow('offered genres');
  expect(draft.step).toBe('genre');
  if (draft.step !== 'genre') throw new Error('Expected genre step');
  const sub = chooseGuidedOption(draft, draft.options[0].id);
  if (sub.step !== 'subgenre') throw new Error('Expected subgenre step');
  const features = chooseGuidedOption(sub, sub.options[0].id);
  if (features.step !== 'features') throw new Error('Expected feature step');
  expect(() => chooseGuidedFeatures(features, ['not-offered'])).toThrow('offered features');
  expect(() => chooseGuidedFeatures(features, ['feature-0', 'feature-0'])).toThrow('duplicates');
  const oneFeature = chooseGuidedFeatures(features, ['feature-1']);
  if (oneFeature.step !== 'cast') throw new Error('Expected cast step');
  expect(oneFeature.features.map((feature) => feature.id)).toEqual(['feature-1']);
  expect(features.step).toBe('features');
  db.suspects = Object.fromEntries(Object.entries(db.suspects).slice(0, 5));
  expect(() => chooseGuidedFeatures(features, [])).toThrow('two compatible unused suspects');
});
