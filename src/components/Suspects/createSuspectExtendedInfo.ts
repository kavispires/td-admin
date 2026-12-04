import type { SuspectExtendedInfoData } from '@types';

export function createSuspectExtendedInfo(id: string): SuspectExtendedInfoData {
  return {
    id,
    prompt: '',
    description: '',
    animal: '',
    occupation: '',
    sexualOrientation: '',
    ethnicity: '',
    economicClass: '',
    educationLevel: '',
    tags: [],
    mbti: '',
    zodiacSign: '',
    alignment: '',
  };
}
