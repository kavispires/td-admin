import { makeSuspect, makeTestimony } from '@components/Daily/utils/games/daily-builders.test-utils';
import type { FeatureFilmDatabase } from './generateFeatureFilm';

export function makeMovieDatabase(): FeatureFilmDatabase {
  const roles = [
    'protagonist',
    'antagonist',
    'sidekick',
    'mentor',
    'rival',
    'villain',
    'henchman',
    'expert',
    'wildcard',
    'narrator',
  ];
  const database: FeatureFilmDatabase = {
    movies: { title: { id: 'title', prefix: 'The', suffix: 'Journey' } },
    genresData: {
      genres: {
        drama: {
          id: 'drama',
          name: { pt: 'Drama', en: 'Drama' },
          description: { pt: 'Um drama', en: 'A drama' },
          rating: 2,
          rolesIds: roles.slice(0, 5),
        },
      },
      subGenres: {
        mystery: {
          id: 'mystery',
          name: { pt: 'Mistério', en: 'Mystery' },
          description: { pt: 'Um mistério', en: 'A mystery' },
          rating: 3,
          rolesIds: ['protagonist'],
        },
      },
      features: {
        twist: { id: 'twist', name: { pt: 'Reviravolta', en: 'Twist' }, probability: 50, rating: 1 },
      },
      roles: {},
    },
    suspects: {},
    suspectsExtended: {},
    testimonies: {},
    testimonyAnswers: {},
    archetypes: {},
    items: {},
  };
  for (const id of roles)
    database.genresData.roles[id] = {
      id,
      title: { pt: id, en: id },
      description: { pt: `Papel ${id}`, en: `Role ${id}` },
      complexity: 3,
      pool: 1,
      type: 'secondary',
    };
  for (let index = 0; index < 12; index++) {
    const actorId = `us-${index + 1}`;
    const testimonyId = `t-${index + 1}-pt`;
    database.suspects[actorId] = makeSuspect(actorId);
    database.testimonies[testimonyId] = makeTestimony(testimonyId);
    database.testimonyAnswers[testimonyId] = {};
    database.items[`item-${index}`] = {
      id: `item-${index}`,
      name: { pt: `Objeto ${index}`, en: `Object ${index}` },
    };
  }

  for (let index = 0; index < 36; index++) {
    const id = `archetype-${index}`;
    database.archetypes[id] = {
      id,
      name: `Archetype ${index}`,
      group: index % 3 === 0 ? 'wisdom' : index % 3 === 1 ? 'courage' : 'love',
      official: true,
      positive: { aspect: `Strength ${index}`, description: `Positive description ${index}` },
      negative: { aspect: `Flaw ${index}`, description: `Negative description ${index}` },
    };
  }
  return database;
}

export function makeGuidedMovieDatabase(): FeatureFilmDatabase {
  const db = makeMovieDatabase();
  db.movies.return = { id: 'return', prefix: 'The', suffix: 'Return' };
  db.movies.reunion = { id: 'reunion', prefix: 'The', suffix: 'Reunion' };
  const genre = db.genresData.genres.drama;
  const subGenre = db.genresData.subGenres.mystery;
  const feature = db.genresData.features.twist;
  db.genresData.genres = {};
  db.genresData.subGenres = {};
  db.genresData.features = {};
  for (let index = 0; index < 3; index++) {
    const genreId = `genre-${index}`;
    const subGenreId = `subgenre-${index}`;
    const featureId = `feature-${index}`;
    db.genresData.genres[genreId] = {
      ...genre,
      id: genreId,
      name: { pt: `Gênero ${index}`, en: `Genre ${index}` },
    };
    db.genresData.subGenres[subGenreId] = {
      ...subGenre,
      id: subGenreId,
      name: { pt: `Subgênero ${index}`, en: `Subgenre ${index}` },
    };
    db.genresData.features[featureId] = {
      ...feature,
      id: featureId,
      name: { pt: `Característica ${index}`, en: `Feature ${index}` },
    };
  }
  return db;
}
