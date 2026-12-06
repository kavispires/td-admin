import { DataLoadingWrapper } from '@components/DataLoadingWrapper';
import { PageLayout } from '@components/Layout';
import { FeatureFilmViewV2 } from '@components/Movie/FeatureFilmViewV2';
import type { MovieActor } from '@components/Movie/generateFeatureFilm';
import {
  type TestimonyAnswers,
  testimoniesDeserializer,
} from '@components/Testimonies/hooks/useTestimoniesResource';
import { useQueryParams } from '@hooks/useQueryParams';
import { useTDResource, useTDResourceNonCollection } from '@hooks/useTDResource';
import { keepPreviousData } from '@tanstack/react-query';
import type {
  CharacterArchetypeData,
  ItemData,
  MovieCardData,
  MovieGenres,
  SuspectExtendedInfoData,
  TestimonyStatementCardData,
} from '@types';
import { RESOURCES_NAMES } from '@utils/resources-list';
import { Layout } from 'antd';

function MovieMaker() {
  const { queryParams, addParam } = useQueryParams({ language: 'pt' });
  const language = queryParams.get('language') === 'en' ? 'en' : 'pt';
  // Gather movie title
  const movieTitleQuery = useTDResource<MovieCardData>(`movies-${language}`, {
    placeholderData: keepPreviousData,
  });
  // Gather movie genres
  const movieGenresQuery = useTDResourceNonCollection<MovieGenres>(RESOURCES_NAMES.MOVIE_GENRES);
  // Gather movie actors
  const movieActorsQuery = useTDResource<MovieActor>(RESOURCES_NAMES.SUSPECTS);
  // Gather extended info about suspects
  const suspectsExtendedQuery = useTDResource<SuspectExtendedInfoData>(
    RESOURCES_NAMES.SUSPECTS_EXTENDED_INFO,
  );
  const testimoniesQuery = useTDResource<TestimonyStatementCardData>(
    `${RESOURCES_NAMES.TESTIMONY_STATEMENTS}-pt`,
  );
  const answersQuery = useTDResource<TestimonyAnswers, Dictionary<string>>(
    RESOURCES_NAMES.TESTIMONY_ANSWERS,
    { select: testimoniesDeserializer },
  );
  const archetypesQuery = useTDResource<CharacterArchetypeData>(
    `${RESOURCES_NAMES.CHARACTER_ARCHETYPES}-${language}`,
    { placeholderData: keepPreviousData },
  );
  // Gather items
  const itemsQuery = useTDResource<ItemData>(RESOURCES_NAMES.ITEMS);

  const queries = [
    movieTitleQuery,
    movieGenresQuery,
    movieActorsQuery,
    suspectsExtendedQuery,
    itemsQuery,
    testimoniesQuery,
    answersQuery,
    archetypesQuery,
  ];
  const hasResponseData = queries.every((query) => query.isSuccess);
  const isLoading = queries.some((query) => query.isLoading);
  const error = queries.find((query) => query.error)?.error ?? null;

  return (
    <PageLayout title="Movie Maker">
      <Layout.Content
        className="content"
        style={{ minWidth: 0 }}
      >
        <DataLoadingWrapper
          error={error}
          hasResponseData={hasResponseData}
          isLoading={isLoading}
        >
          {hasResponseData && !error && movieGenresQuery.data && (
            <FeatureFilmViewV2
              canGenerate={!movieTitleQuery.isPlaceholderData && !archetypesQuery.isPlaceholderData}
              database={{
                suspectsExtended: suspectsExtendedQuery.data,
                testimonies: testimoniesQuery.data,
                testimonyAnswers: answersQuery.data,
                archetypes: archetypesQuery.data,
                items: itemsQuery.data,
                suspects: movieActorsQuery.data,
                genresData: movieGenresQuery.data,
                movies: movieTitleQuery.data,
              }}
              language={language}
              onLanguageChange={(value) => addParam('language', value)}
            />
          )}
        </DataLoadingWrapper>
      </Layout.Content>
    </PageLayout>
  );
}

export default MovieMaker;
