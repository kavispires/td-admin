import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { expect, it } from 'vitest';
import { formatSuspectCopyMessage } from './SuspectCopyMessage';

const suspect: SuspectCardData = {
  id: 'us-001',
  name: { pt: 'Alice', en: 'Alice' },
  persona: { pt: 'A detetive', en: 'The detective' },
  deck: 'adult',
  gender: 'female',
  race: 'black',
  age: '30-40',
  build: 'average',
  height: 'tall',
  features: ['longHair', 'blackHair'],
};
const extended: SuspectExtendedInfoData = {
  id: suspect.id,
  prompt: 'A detective in a coat',
  description: 'Careful',
  animal: 'fox',
  occupation: 'detective',
  mbti: 'INTJ',
  zodiacSign: 'aries',
  alignment: 'lawful-good',
  ethnicity: '',
  tags: ['clever', 'observant'],
};

it('substitutes repeated bilingual, core, and extended placeholders with comma-separated lists', () => {
  const result = formatSuspectCopyMessage(
    '<name.pt> (<persona.en>), <age>, <features>, <animal>, <tags>. <name.pt>!',
    suspect,
    extended,
  );
  expect(result).toEqual({
    text: 'Alice (The detective), 30-40, longHair, blackHair, fox, clever, observant. Alice!',
    missingFields: [],
    unknownFields: [],
  });
});

it('distinguishes missing values from false values and reports unknown placeholders only once', () => {
  expect(
    formatSuspectCopyMessage('<animal>|<features>|<animal>|<gbExclusive>|<constructor>|<constructor>', {
      ...suspect,
      features: [],
      gbExclusive: false,
    }),
  ).toEqual({
    text: '|||false|<constructor>|<constructor>',
    missingFields: ['animal', 'features'],
    unknownFields: ['constructor'],
  });
});

it('rejects deprecated extended-info placeholders even if legacy values are present', () => {
  const template = '<sexualOrientation>|<economicClass>|<educationLevel>';
  expect(
    formatSuspectCopyMessage(template, suspect, {
      ...extended,
      sexualOrientation: 'legacy-orientation',
      economicClass: 'legacy-class',
      educationLevel: 'legacy-education',
    }),
  ).toEqual({
    text: template,
    missingFields: [],
    unknownFields: ['sexualOrientation', 'economicClass', 'educationLevel'],
  });
});

it('preserves newlines and placeholder-like text in values without recursively replacing it', () => {
  expect(
    formatSuspectCopyMessage('Name: <name.en>\nAge: <age>', {
      ...suspect,
      name: { ...suspect.name, en: '<age> $&' },
    }),
  ).toEqual({
    text: 'Name: <age> $&\nAge: 30-40',
    missingFields: [],
    unknownFields: [],
  });
});
