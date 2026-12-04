import type {
  TestimonyAnswers,
  TestimonyAnswersValues,
} from '@components/Testimonies/hooks/useTestimoniesResource';
import { deserializeFirestoreData } from '@utils/firestore';
import { sortJsonKeys } from '@utils/json';
import { deepCleanObject } from '@utils/object';
import { uniq } from 'lodash';
import normalizeValues from './utils';

/**
 * Combines staged answers with weighted live contributions, merging legacy suspect IDs
 * before normalization and filtering only explicitly excluded questions.
 */
export function prepareTestimoniesForDownload(
  localData: Dictionary<TestimonyAnswers>,
  firebaseRawData: Dictionary<string>,
  wipeIds: string[],
): Dictionary<Dictionary<string>> {
  const parsedData = deserializeFirestoreData<Dictionary<string>>(firebaseRawData);
  const serverData: Dictionary<TestimonyAnswers> = {};

  Object.values(parsedData).forEach((testimonySuspectAnswers) => {
    Object.entries(testimonySuspectAnswers).forEach(([questionKey, answersBySuspectsStr]) => {
      if (!serverData[questionKey]) serverData[questionKey] = {};
      const parsedSuspectAnswers: TestimonyAnswers = JSON.parse(answersBySuspectsStr);
      Object.entries(parsedSuspectAnswers).forEach(([suspectId, values]) => {
        if (!serverData[questionKey][suspectId]) serverData[questionKey][suspectId] = [];
        serverData[questionKey][suspectId].push(...values.map((value) => value * 3));
      });
    });
  });

  const results: Dictionary<Dictionary<string>> = {};
  const allQuestionKeys = uniq([...Object.keys(localData), ...Object.keys(serverData)]);
  allQuestionKeys.forEach((questionKey) => {
    results[questionKey] = {};
    const localEntry = localData[questionKey] || {};
    const serverEntry = serverData[questionKey] || {};
    const allSuspectIds = uniq([...Object.keys(localEntry), ...Object.keys(serverEntry)]);
    const groupedValues: Dictionary<TestimonyAnswersValues[]> = {};

    allSuspectIds.forEach((suspectId) => {
      let targetId = suspectId;
      if (suspectId.startsWith('us-') && suspectId.split('-')[1].length < 3) {
        targetId = `us-${Number(suspectId.split('-')[1]).toString().padStart(3, '0')}`;
      }
      if (!groupedValues[targetId]) groupedValues[targetId] = [];
      if (localEntry[suspectId]) groupedValues[targetId].push(...localEntry[suspectId]);
      if (serverEntry[suspectId]) groupedValues[targetId].push(...serverEntry[suspectId]);
    });

    Object.entries(groupedValues).forEach(([suspectId, combinedValues]) => {
      if (combinedValues.length > 0) {
        results[questionKey][suspectId] = JSON.stringify(normalizeValues(combinedValues));
      }
    });
  });

  wipeIds.forEach((wipeId) => {
    delete results[wipeId];
  });
  return sortJsonKeys(deepCleanObject(results));
}
