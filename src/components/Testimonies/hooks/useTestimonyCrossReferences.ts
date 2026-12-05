import { useTDResourceNonCollection } from '@hooks/useTDResource';
import type { TestimonyCrossReferenceData } from '@types';
import { RESOURCES_NAMES } from '@utils/resources-list';
import { useMemo } from 'react';

type TraitField = 'mbti' | 'zodiac' | 'alignment';
type TraitRelation = { related: string[]; unrelated: string[] };
type CrossReferenceCollection = TestimonyCrossReferenceData[] | Dictionary<TestimonyCrossReferenceData>;

export type TestimonyTraitRelations = {
  id: string;
  mbti?: TraitRelation;
  zodiac?: TraitRelation;
  alignment?: TraitRelation;
};

/**
 * Indexes trait-first cross-references by testimony for scoring and display.
 * Accepts published arrays or dictionaries and counts each association only once.
 * Alignment's neutral record tracks analysed testimonies, not trait evidence.
 */
export function useTestimonyCrossReferences() {
  const mbtiQuery = useTDResourceNonCollection<CrossReferenceCollection>(
    `${RESOURCES_NAMES.SUSPECT_TESTIMONY_CROSSREFERENCE_MBTI}-pt`,
  );
  const zodiacQuery = useTDResourceNonCollection<CrossReferenceCollection>(
    `${RESOURCES_NAMES.SUSPECT_TESTIMONY_CROSSREFERENCE_ZODIAC}-pt`,
  );
  const alignmentQuery = useTDResourceNonCollection<CrossReferenceCollection>(
    `${RESOURCES_NAMES.SUSPECT_TESTIMONY_CROSSREFERENCE_ALIGNMENT}-pt`,
  );

  const data = useMemo(() => {
    const result: Dictionary<TestimonyTraitRelations> = {};
    const sources: { field: TraitField; records: CrossReferenceCollection | undefined }[] = [
      { field: 'mbti', records: mbtiQuery.data },
      { field: 'zodiac', records: zodiacQuery.data },
      { field: 'alignment', records: alignmentQuery.data },
    ];
    for (const { field, records } of sources) {
      for (const record of Object.values(records ?? {})) {
        if (field === 'alignment' && record.id.toLowerCase() === 'neutral') continue;
        for (const kind of ['related', 'unrelated'] as const) {
          const testimonyIds =
            kind === 'related' ? record.relatedTestimonyIds : (record.unrelatedTestimonyIds ?? []);
          for (const testimonyId of new Set(testimonyIds)) {
            result[testimonyId] ??= { id: testimonyId };
            const testimony = result[testimonyId];
            testimony[field] ??= { related: [], unrelated: [] };
            const relation = testimony[field];
            if (!relation[kind].includes(record.id)) relation[kind].push(record.id);
          }
        }
      }
    }
    return result;
  }, [mbtiQuery.data, zodiacQuery.data, alignmentQuery.data]);

  const queries = [mbtiQuery, zodiacQuery, alignmentQuery];
  return {
    data,
    isSuccess: queries.every((query) => query.isSuccess),
    isLoading: queries.some((query) => query.isLoading),
    isError: queries.some((query) => query.isError),
    error: queries.find((query) => query.isError)?.error ?? null,
  };
}
