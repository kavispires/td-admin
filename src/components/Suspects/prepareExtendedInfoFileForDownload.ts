import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { sortJsonKeys } from '@utils/json';
import { mapValues, omit } from 'lodash';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';

export function prepareExtendedInfoFileForDownload(
  data: Dictionary<SuspectExtendedInfoData>,
  suspectsData?: Dictionary<SuspectCardData>,
) {
  const entries = mapValues(data, (entry) =>
    omit(entry, ['sexualOrientation', 'economicClass', 'educationLevel']),
  );

  for (const [suspectId, suspect] of Object.entries(suspectsData ?? {})) {
    if (entries[suspectId] === undefined && suspect.deck === 'adult') {
      entries[suspectId] = createSuspectExtendedInfo(suspectId);
    }
  }

  return sortJsonKeys(entries, ['id', 'prompt', 'description', 'animal', 'occupation', 'ethnicity', 'tags']);
}
