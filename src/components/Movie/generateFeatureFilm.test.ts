import { createSuspectExtendedInfo } from '@components/Suspects/createSuspectExtendedInfo';
import { random } from 'lodash';
import { afterEach, expect, it, vi } from 'vitest';
import { generateFeatureFilm } from './generateFeatureFilm';
import { makeMovieDatabase } from './movieMaker.test-utils';

vi.mock('lodash', async (importOriginal) => {
  const original = await importOriginal<{ default: typeof import('lodash') }>();
  return { ...original.default, ...original, random: vi.fn(original.default.random) };
});
afterEach(() => vi.mocked(random).mockReset());

it.each(['movie', 'show'] as const)(
  'allocates one unique fact and three globally unique archetypes for every %s character',
  (type) => {
    const db = makeMovieDatabase();
    db.testimonies.duplicate = {
      ...db.testimonies['t-1-pt'],
      id: 'duplicate',
      statement: '  GOSTA DE t-1-pt  ',
    };
    db.testimonies.deprecated = { ...db.testimonies['t-2-pt'], id: 'deprecated', deprecated: true };
    db.testimonies.blank = { ...db.testimonies['t-2-pt'], id: 'blank', statement: ' ' };
    const film = generateFeatureFilm(type, 'en', db);
    const count = type === 'movie' ? 5 : 10;
    expect(film.castingRoles).toHaveLength(count);
    const facts = film.castingRoles.map((role) => role.fact);
    expect(new Set(facts.map((fact) => fact.testimonyId)).size).toBe(count);
    expect(new Set(facts.map((fact) => fact.statement.trim().toLowerCase())).size).toBe(count);
    expect(facts.some((fact) => ['blank', 'deprecated'].includes(fact.testimonyId))).toBe(false);
    const personalities = film.castingRoles.flatMap((role) => role.personality);
    expect(personalities).toHaveLength(count * 3);
    expect(new Set(personalities.map((entry) => entry.archetype.id)).size).toBe(count * 3);
    expect(
      film.castingRoles.every(
        (role) => new Set(role.personality.map((entry) => entry.archetype.group)).size === 3,
      ),
    ).toBe(true);
    expect(new Set(film.castingRoles.map((role) => role.actor.id)).size).toBe(count);
    expect(film.props).toHaveLength(3);
    expect(film.props.map(({ purpose }) => purpose)).toEqual(['story', 'climax', 'red-herring']);
    expect(new Set(film.props.map(({ item }) => item.id)).size).toBe(3);
    expect(film.rating).toBe(5 + film.features.length);
    expect(film.prompt).toContain(type === 'movie' ? 'Three acts' : '8 episodes');
    expect(db.archetypes).toEqual(makeMovieDatabase().archetypes);
  },
);

it.each([
  { values: [4], answer: 'yes' },
  { values: [-4], answer: 'no' },
])(
  'uses a defined $answer from exact testimony/suspect IDs and includes its semantics in the prompt',
  ({ values, answer }) => {
    const db = makeMovieDatabase();
    for (const id of Object.keys(db.testimonies)) {
      db.testimonyAnswers[id] = Object.fromEntries(
        Object.keys(db.suspects).map((actorId) => [actorId, values]),
      );
    }
    const film = generateFeatureFilm('movie', 'en', db);
    expect(film.castingRoles.every((role) => role.fact.answer === answer && !role.fact.probable)).toBe(true);
    expect(film.prompt).not.toContain('Probably yes');
    expect(film.prompt).not.toContain('Probably no');
    expect(film.prompt).toContain('No means it does not apply');
    for (const role of film.castingRoles) {
      expect(film.prompt).toContain(`"${role.fact.statement}"`);
      expect(film.prompt).toContain(answer === 'yes' ? '— Yes.' : '— No.');
    }
  },
);

it.each([
  { name: 'missing', values: [] },
  { name: 'insufficient', values: [1] },
  { name: 'tied', values: [4, -4] },
])('qualifies a coin flip when answers are $name', ({ values }) => {
  const db = makeMovieDatabase();
  for (const id of Object.keys(db.testimonies))
    db.testimonyAnswers[id] = Object.fromEntries(
      Object.keys(db.suspects).map((actorId) => [actorId, values]),
    );
  for (const coin of [0, 1]) {
    vi.mocked(random).mockReturnValue(coin);
    const film = generateFeatureFilm('movie', 'pt', db);
    expect(
      film.castingRoles.every((role) => role.fact.probable && role.fact.answer === (coin ? 'yes' : 'no')),
    ).toBe(true);
    expect(film.prompt).toContain(coin ? 'Provavelmente Sim' : 'Provavelmente Não');
    expect(film.prompt).toContain('suposição ficcional');
    vi.mocked(random).mockReset();
  }
});

it('does not match another language or another suspect by numeric ID', () => {
  const db = makeMovieDatabase();
  for (const id of Object.keys(db.testimonies)) {
    db.testimonyAnswers[id.replace('-pt', '-en')] = Object.fromEntries(
      Object.keys(db.suspects).map((actorId) => [actorId, [32]]),
    );
    db.testimonyAnswers[id] = { 'us-999': [32] };
  }
  expect(generateFeatureFilm('movie', 'en', db).castingRoles.every((role) => role.fact.probable)).toBe(true);
});

it('applies role mixes and copies exactly the selected resource aspects into both prompt languages', () => {
  const db = makeMovieDatabase();
  for (const language of ['pt', 'en'] as const) {
    const film = generateFeatureFilm('show', language, db);
    for (const role of film.castingRoles) {
      const positive = role.personality.filter((entry) => entry.polarity === 'positive').length;
      if (['protagonist', 'sidekick', 'mentor', 'expert'].includes(role.id)) expect(positive).toBe(2);
      else if (['antagonist', 'rival', 'villain', 'henchman'].includes(role.id)) expect(positive).toBe(1);
      else expect([1, 2]).toContain(positive);
      for (const { archetype, polarity } of role.personality) {
        expect(film.prompt).toContain(archetype[polarity].aspect);
        expect(film.prompt).toContain(archetype[polarity].description);
      }
      expect(film.prompt).toContain(role.fact.statement);
    }
  }
});

it('resets uniqueness on each production and retains required roles beyond the target', () => {
  const db = makeMovieDatabase();
  db.genresData.genres.drama.rolesIds = Object.keys(db.genresData.roles);
  for (let run = 0; run < 2; run++) {
    const film = generateFeatureFilm('movie', 'en', db);
    expect(film.castingRoles).toHaveLength(10);
    expect(new Set(film.castingRoles.map((role) => role.id)).size).toBe(10);
  }
});

it.each([
  {
    name: 'actors',
    change: (db: ReturnType<typeof makeMovieDatabase>) => {
      db.suspects = {};
    },
  },
  {
    name: 'testimony facts',
    change: (db: ReturnType<typeof makeMovieDatabase>) => {
      db.testimonies = {};
    },
  },
  {
    name: 'archetypes',
    change: (db: ReturnType<typeof makeMovieDatabase>) => {
      db.archetypes = {};
    },
  },
  {
    name: 'key objects',
    change: (db: ReturnType<typeof makeMovieDatabase>) => {
      db.items = {};
    },
  },
])('rejects insufficient unique $name instead of repeating or shrinking the cast', ({ name, change }) => {
  const db = makeMovieDatabase();
  change(db);
  expect(() => generateFeatureFilm('movie', 'en', db)).toThrow(`Not enough unique ${name}`);
});

it('reports missing story data and invalid role references explicitly', () => {
  const db = makeMovieDatabase();
  db.movies = {};
  expect(() => generateFeatureFilm('movie', 'en', db)).toThrow('Movie titles');
  db.movies = makeMovieDatabase().movies;
  db.genresData.genres.drama.rolesIds = ['missing'];
  expect(() => generateFeatureFilm('movie', 'en', db)).toThrow('unavailable character role');
});

it('allocates a feasible uneven group distribution without stranding later characters', () => {
  const db = makeMovieDatabase();
  Object.values(db.archetypes).forEach((archetype, index) => {
    archetype.group = index < 16 ? 'wisdom' : index < 25 ? 'love' : index < 31 ? 'courage' : 'darkness';
  });
  const film = generateFeatureFilm('show', 'en', db);
  expect(
    film.castingRoles.every(
      (role) => new Set(role.personality.map((entry) => entry.archetype.group)).size === 3,
    ),
  ).toBe(true);
  expect(
    new Set(film.castingRoles.flatMap((role) => role.personality.map((entry) => entry.archetype.id))).size,
  ).toBe(30);
});

it('rejects an insufficient group distribution even with enough total archetypes', () => {
  const db = makeMovieDatabase();
  Object.values(db.archetypes).forEach((archetype, index) => {
    archetype.group = index < 26 ? 'wisdom' : index < 31 ? 'love' : 'courage';
  });
  expect(() => generateFeatureFilm('show', 'en', db)).toThrow('Not enough distinct archetype groups');
});

it.each(['pt', 'en'] as const)('generates %s prompts for published suspects without personas', (language) => {
  const db = makeMovieDatabase();
  db.suspects = Object.fromEntries(
    Object.entries(db.suspects).map(([id, { persona: _persona, ...actor }]) => [id, actor]),
  );
  const film = generateFeatureFilm('movie', language, db);
  expect(film.castingRoles).toHaveLength(5);
  expect(film.prompt).not.toContain('Persona:');
  expect(film.prompt).not.toContain('undefined');
  expect(film.prompt).toContain(language === 'pt' ? 'Fato:' : 'Fact:');
});

it('uses character descriptions and likely personas without polarity labels in the prompt', () => {
  const db = makeMovieDatabase();
  for (const actor of Object.values(db.suspects)) {
    actor.persona = { pt: 'Investigador', en: 'Investigator' };
    db.suspectsExtended[actor.id] = {
      ...createSuspectExtendedInfo(actor.id),
      description: `Portrait ${actor.id}`,
    };
  }
  const film = generateFeatureFilm('movie', 'en', db);
  for (const role of film.castingRoles) {
    expect(role.characterDescription).toBe(`Portrait ${role.actor.id}`);
    expect(film.prompt).toContain(`Description: Portrait ${role.actor.id}`);
  }
  expect(film.prompt).toContain('Likely persona: Investigator');
  expect(film.prompt).not.toMatch(/\((Positive|Negative)\)/);
  expect(film.prompt).toContain('Overall story:');
  expect(film.prompt).toContain('Climax key:');
  expect(film.prompt).toContain('Red herring:');
});

it.each([6, 8, 10] as const)('uses %s episodes in TV-show instructions and result', (episodes) => {
  const film = generateFeatureFilm('show', 'en', makeMovieDatabase(), episodes);
  expect(film.episodes).toBe(episodes);
  expect(film.prompt).toContain(`${episodes}-episode TV show`);
  expect(film.prompt).toContain(`${episodes} episodes with gradual introduction`);
});

it('keeps every romantic role in the protagonist deck and reserves compatible partners', () => {
  const db = makeMovieDatabase();
  db.genresData.roles.romance = {
    ...db.genresData.roles.sidekick,
    id: 'romance',
    type: 'love',
  };
  db.genresData.genres.drama.rolesIds = ['protagonist', 'romance', 'mentor', 'rival', 'antagonist'];
  Object.values(db.suspects).forEach((actor, index) => {
    actor.deck = index < 6 ? 'adult' : 'kid';
  });
  for (let run = 0; run < 10; run++) {
    const film = generateFeatureFilm('movie', 'en', db);
    const protagonist = film.castingRoles.find((role) => role.id === 'protagonist');
    const romance = film.castingRoles.find((role) => role.id === 'romance');
    expect(romance?.actor.deck).toBe(protagonist?.actor.deck);
    expect(romance?.actor.id).not.toBe(protagonist?.actor.id);
  }
});

it('restricts sexualized roles to adult characters in the protagonist deck', () => {
  const db = makeMovieDatabase();
  db.genresData.roles['eye-candy'] = { ...db.genresData.roles.sidekick, id: 'eye-candy', type: 'visual' };
  db.genresData.genres.drama.rolesIds = ['protagonist', 'eye-candy', 'mentor', 'rival', 'antagonist'];
  Object.values(db.suspects).forEach((actor, index) => {
    actor.deck = index < 6 ? 'adult' : 'kid';
  });
  const film = generateFeatureFilm('movie', 'en', db);
  expect(film.castingRoles.find((role) => role.id === 'protagonist')?.actor.deck).toBe('adult');
  expect(film.castingRoles.find((role) => role.id === 'eye-candy')?.actor.deck).toBe('adult');
  Object.values(db.suspects).forEach((actor) => {
    actor.deck = 'kid';
  });
  expect(() => generateFeatureFilm('movie', 'en', db)).toThrow('No compatible suspect');
});

it('does not give NSFW testimony facts to characters outside the adult deck', () => {
  const db = makeMovieDatabase();
  Object.values(db.suspects).forEach((actor) => {
    actor.deck = 'kid';
  });
  Object.values(db.testimonies).forEach((statement, index) => {
    statement.nsfw = index < 6;
  });
  const film = generateFeatureFilm('movie', 'en', db);
  expect(film.castingRoles.every((role) => !db.testimonies[role.fact.testimonyId].nsfw)).toBe(true);
});
