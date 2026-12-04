import type { SuspectExtendedInfoData } from '@types';

export function createSuspectExtendedInfo(id: string): SuspectExtendedInfoData {
  return {
    id,
    prompt: '',
    description: '',
    animal: '',
    occupation: '',
    ethnicity: '',
    tags: [],
    mbti: '',
    zodiacSign: '',
    alignment: '',
  };
}
