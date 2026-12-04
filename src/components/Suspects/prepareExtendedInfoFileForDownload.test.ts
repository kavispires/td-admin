import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { expect, it } from 'vitest';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import { prepareExtendedInfoFileForDownload } from './prepareExtendedInfoFileForDownload';

const suspect: SuspectCardData = {
  id: 'us-001',
  name: { en: 'Alice', pt: 'Alice' },
  persona: { en: 'The detective', pt: 'A detetive' },
  deck: 'adult',
  gender: 'female',
  race: 'black',
  age: '30-40',
  build: 'average',
  height: 'tall',
  features: ['longHair'],
};

it('omits deprecated fields from exports while preserving current fields and the original data', () => {
  const current = {
    ...createSuspectExtendedInfo(suspect.id),
    description: 'A careful investigator',
    tags: ['observant'],
    legacyNote: 'Preserve unrelated data',
  };
  const legacy = {
    ...current,
    sexualOrientation: 'legacy-orientation',
    economicClass: 'legacy-class',
    educationLevel: 'legacy-education',
  };
  const data = { [suspect.id]: legacy };
  const snapshot = structuredClone(data);
  expect(prepareExtendedInfoFileForDownload(data)).toEqual({ [suspect.id]: current });
  expect(data).toEqual(snapshot);
});

it('adds current-schema defaults only for missing adults without changing source entries', () => {
  const data: Dictionary<SuspectExtendedInfoData> = {};
  const teenager: SuspectCardData = { ...suspect, id: 'us-002', deck: 'teen' };
  const result = prepareExtendedInfoFileForDownload(data, {
    [suspect.id]: suspect,
    [teenager.id]: teenager,
  });
  expect(Object.keys(result)).toEqual([suspect.id]);
  expect(result[suspect.id]).toMatchObject({ id: suspect.id, prompt: '', description: '', tags: [] });
  expect(result[suspect.id]).not.toHaveProperty('sexualOrientation');
  expect(result[suspect.id]).not.toHaveProperty('economicClass');
  expect(result[suspect.id]).not.toHaveProperty('educationLevel');
  expect(data).toEqual({});
});
