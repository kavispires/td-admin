import {
  type TestimonyAnswers,
  testimoniesDeserializer,
} from '@components/Testimonies/hooks/useTestimoniesResource';
import { calculateSuspectAnswersData } from '@components/Testimonies/utils';
import type { UseResourceFirestoreDataReturnType } from '@hooks/useResourceFirestoreData';
import { useTDResource } from '@hooks/useTDResource';
import type { SuspectExtendedInfoData, TestimonyStatementExtendedInfoData } from '@types';
import { RESOURCES_NAMES } from '@utils/resources-list';
import { App } from 'antd';
import { ZODIAC_SIGN_OPTIONS } from './options';

const POSITIVE_WEIGHT = 3;
const NEUTRAL_WEIGHT = 1;
const MESSAGE_KEY = 'suspect-testimony-inference';

function addTraitScores(
  counts: Dictionary<number>,
  relation: { related: string[]; unrelated: string[] } | undefined,
  positive: boolean,
) {
  if (!relation) return;
  for (const trait of relation.related) {
    const key = trait.toLowerCase();
    counts[key] = (counts[key] ?? 0) + (positive ? POSITIVE_WEIGHT : -NEUTRAL_WEIGHT);
  }
  for (const trait of relation.unrelated) {
    const key = trait.toLowerCase();
    counts[key] = (counts[key] ?? 0) + (positive ? -NEUTRAL_WEIGHT : NEUTRAL_WEIGHT);
  }
}

function inferMBTI(counts: Dictionary<number>) {
  const letters: string[] = [];
  for (const [left, right] of ['ei', 'sn', 'tf', 'jp']) {
    const leftScore = counts[left] ?? 0;
    const rightScore = counts[right] ?? 0;
    if (leftScore === rightScore) return undefined;
    letters.push(leftScore > rightScore ? left : right);
  }
  return letters.join('').toUpperCase();
}

function inferZodiac(counts: Dictionary<number>) {
  const candidates = ZODIAC_SIGN_OPTIONS.map(({ value }) => ({ value, score: counts[value] ?? 0 }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);
  if (!candidates.length || candidates[0].score === candidates[1]?.score) return undefined;
  return candidates[0].value;
}

/**
 * Splits a signed axis into symmetric thirds. Positive neutral evidence widens
 * the neutral range; evidence only against neutral cannot choose a direction.
 */
function inferAxis(negative: number, neutral: number, positive: number): 0 | 1 | 2 | undefined {
  const range = Math.abs(negative) + Math.abs(positive) + Math.max(neutral, 0);
  if (!range) return undefined;
  const position = (positive - negative) / range;
  if (position < -1 / 3) return 0;
  if (position > 1 / 3) return 2;
  return 1;
}

function inferAlignment(counts: Dictionary<number>) {
  const ethicalScores = { lawful: 0, neutral: 0, chaotic: 0 };
  const moralScores = { good: 0, neutral: 0, evil: 0 };
  for (const [alignment, score] of Object.entries(counts)) {
    const [ethical, moral] = alignment === 'true-neutral' ? ['neutral', 'neutral'] : alignment.split('-');
    if (ethical === 'lawful' || ethical === 'neutral' || ethical === 'chaotic') {
      ethicalScores[ethical] += score;
    }
    if (moral === 'good' || moral === 'neutral' || moral === 'evil') {
      moralScores[moral] += score;
    }
    // Retain the individual moral-axis keys expected by the previous scorer.
    if (alignment === 'good' || alignment === 'evil') moralScores[alignment] += score;
  }
  const ethicalIndex = inferAxis(ethicalScores.lawful, ethicalScores.neutral, ethicalScores.chaotic);
  const moralIndex = inferAxis(moralScores.good, moralScores.neutral, moralScores.evil);
  if (ethicalIndex === undefined || moralIndex === undefined) return undefined;
  const ethical = ['lawful', 'neutral', 'chaotic'][ethicalIndex];
  const moral = ['good', 'neutral', 'evil'][moralIndex];
  return ethical === 'neutral' && moral === 'neutral' ? 'true-neutral' : `${ethical}-${moral}`;
}

/**
 * Infers MBTI, zodiac, and alignment from sufficiently decisive testimony answers.
 * Related yes/no answers score +3/-1; unrelated yes/no answers score -1/+1.
 * Inconclusive fields retain their existing values, and resource failures/loading
 * never stage edits. Successful changes are staged locally, not saved to Firestore.
 *
 * @param addExtendedInfoEntryToUpdate - Stages the updated extended-info record
 * @returns An async inference action; fields without conclusive evidence are preserved
 */
export function useInferFieldsFromTestimonies(
  addExtendedInfoEntryToUpdate: UseResourceFirestoreDataReturnType<SuspectExtendedInfoData>['addEntryToUpdate'],
) {
  const { message } = App.useApp();
  const testimoniesExtendedInfoQuery = useTDResource<TestimonyStatementExtendedInfoData>(
    RESOURCES_NAMES.TESTIMONIES_EXTENDED_INFO,
  );
  const testimonyAnswersQuery = useTDResource<TestimonyAnswers, Dictionary<string>>(
    RESOURCES_NAMES.TESTIMONY_ANSWERS,
    { select: testimoniesDeserializer },
  );

  const onInfer = async (suspectExtendedInfo: SuspectExtendedInfoData) => {
    if (testimoniesExtendedInfoQuery.isError || testimonyAnswersQuery.isError) {
      message.error({
        key: MESSAGE_KEY,
        content: `Could not load testimony data: ${testimoniesExtendedInfoQuery.error?.message ?? testimonyAnswersQuery.error?.message ?? 'Resource unavailable'}. No suspect fields were changed.`,
      });
      return;
    }
    if (!testimoniesExtendedInfoQuery.isSuccess || !testimonyAnswersQuery.isSuccess) {
      message.warning({
        key: MESSAGE_KEY,
        content:
          'Testimony data is still loading. Try inference again after it loads. No suspect fields were changed.',
      });
      return;
    }

    const mbtiCounts: Dictionary<number> = {};
    const zodiacCounts: Dictionary<number> = {};
    const alignmentCounts: Dictionary<number> = {};
    for (const [testimonyId, testimony] of Object.entries(testimoniesExtendedInfoQuery.data)) {
      const { enoughData, projection } = calculateSuspectAnswersData(
        suspectExtendedInfo.id,
        testimonyId,
        testimonyAnswersQuery.data[testimonyId] ?? {},
      );
      if (!enoughData || !projection) continue;
      const positive = projection === '👍';
      addTraitScores(mbtiCounts, testimony.mbti, positive);
      addTraitScores(zodiacCounts, testimony.zodiac, positive);
      addTraitScores(alignmentCounts, testimony.alignment, positive);
    }

    console.log('Evaluating:', suspectExtendedInfo.id);
    console.log('MBTI counts so far:', mbtiCounts);
    console.log('Zodiac counts so far:', zodiacCounts);
    console.log('Alignment counts so far:', alignmentCounts);

    const updatedExtendedInfo = {
      ...suspectExtendedInfo,
      mbti: inferMBTI(mbtiCounts) ?? suspectExtendedInfo.mbti,
      zodiacSign: inferZodiac(zodiacCounts) ?? suspectExtendedInfo.zodiacSign,
      alignment: inferAlignment(alignmentCounts) ?? suspectExtendedInfo.alignment,
    };
    if (
      updatedExtendedInfo.mbti === suspectExtendedInfo.mbti &&
      updatedExtendedInfo.zodiacSign === suspectExtendedInfo.zodiacSign &&
      updatedExtendedInfo.alignment === suspectExtendedInfo.alignment
    ) {
      message.info({
        key: MESSAGE_KEY,
        content: `No inferred changes for ${suspectExtendedInfo.id}; existing values were kept.`,
      });
      return;
    }
    addExtendedInfoEntryToUpdate(suspectExtendedInfo.id, updatedExtendedInfo);
  };

  return onInfer;
}
