// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { App, ConfigProvider } from 'antd';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { createSuspectExtendedInfo } from './createSuspectExtendedInfo';
import { SuspectDrawer } from './SuspectDrawer';

const mocks = vi.hoisted(() => ({ infer: vi.fn(), copy: vi.fn() }));
vi.mock('@hooks/useCopyToClipboardFunction', () => ({
  useCopyToClipboardFunction: () => mocks.copy,
}));
vi.mock('./SuspectImageCard', () => ({
  SuspectImageCard: () => null,
}));
vi.mock('./useInferFieldsFromTestimonies', () => ({
  useInferFieldsFromTestimonies:
    (update: (id: string, entry: SuspectExtendedInfoData) => void) =>
    async (entry: SuspectExtendedInfoData) => {
      mocks.infer(entry);
      update(entry.id, { ...entry, mbti: 'INTJ', zodiacSign: 'aries', alignment: 'lawful-good' });
    },
}));

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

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
  features: ['longHair', 'blackHair'],
};

function setup(initial: Dictionary<SuspectExtendedInfoData> = {}) {
  const updateExtended = vi.fn();
  const updateCore = vi.fn();

  function Harness() {
    const [entries, setEntries] = useState(initial);
    const [suspects, setSuspects] = useState({ [suspect.id]: suspect });
    return (
      <SuspectDrawer
        addExtendedInfoEntryToUpdate={(id, entry) => {
          updateExtended(id, entry);
          setEntries((previous) => ({ ...previous, [id]: entry }));
        }}
        addSuspectEntryToUpdate={(id, entry) => {
          updateCore(id, entry);
          setSuspects((previous) => ({ ...previous, [id]: entry }));
        }}
        personalityOptions={[]}
        suspects={suspects}
        suspectsExtendedInfos={entries}
      />
    );
  }

  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <MemoryRouter initialEntries={[`/?suspectId=${suspect.id}&drawerTab=Extended`]}>
          <Harness />
        </MemoryRouter>
      </App>
    </ConfigProvider>,
  );
  return { updateExtended, updateCore, user: userEvent.setup() };
}

function getJsonModal() {
  const modal = screen.getByText(`Suspect JSON (${suspect.id})`).closest('[role="dialog"]');
  if (!(modal instanceof HTMLElement)) throw new Error('JSON modal is missing');
  return within(modal);
}

it('opens both raw entries in a read-only JSON modal and closes without changing data', async () => {
  const extended = {
    ...createSuspectExtendedInfo(suspect.id),
    description: 'A careful investigator',
    tags: ['observant'],
    extraMetadata: { preserved: true },
  };
  const { updateExtended, updateCore, user } = setup({ [suspect.id]: extended });
  await user.click(screen.getByRole('button', { name: 'View suspect JSON' }));
  const modal = getJsonModal();
  const coreJson = modal.getByLabelText('Suspect JSON');
  const extendedJson = modal.getByLabelText('SuspectExtendedInfo JSON');
  expect(coreJson).toHaveProperty('readOnly', true);
  expect(extendedJson).toHaveProperty('readOnly', true);
  expect(coreJson).toHaveProperty('value', JSON.stringify(suspect, null, 2));
  expect(extendedJson).toHaveProperty('value', JSON.stringify(extended, null, 2));
  await user.click(modal.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(screen.queryByText(`Suspect JSON (${suspect.id})`)).toBeNull());
  expect(screen.getByPlaceholderText('Description')).toHaveProperty('value', extended.description);
  expect(updateCore).not.toHaveBeenCalled();
  expect(updateExtended).not.toHaveBeenCalled();
});

it('shows missing extended info as null without creating an entry', async () => {
  const { updateExtended, updateCore, user } = setup();
  await user.click(screen.getByRole('button', { name: 'View suspect JSON' }));
  const modal = getJsonModal();
  expect(modal.getByText('No extended-info entry exists for this suspect.')).toBeTruthy();
  expect(modal.getByLabelText('SuspectExtendedInfo JSON')).toHaveProperty('value', 'null');
  expect(updateCore).not.toHaveBeenCalled();
  expect(updateExtended).not.toHaveBeenCalled();
});

it('shows current pending core and extended-info edits instead of saved snapshots', async () => {
  const { updateExtended, updateCore, user } = setup();
  const name = screen.getByPlaceholderText('Name in EN');
  fireEvent.change(name, { target: { value: 'Alicia' } });
  fireEvent.blur(name);
  const description = screen.getByPlaceholderText('Description');
  fireEvent.change(description, { target: { value: 'New description' } });
  fireEvent.blur(description);
  await user.click(screen.getByRole('button', { name: 'View suspect JSON' }));
  const modal = getJsonModal();
  expect(modal.getByLabelText('Suspect JSON')).toHaveProperty(
    'value',
    JSON.stringify({ ...suspect, name: { ...suspect.name, en: 'Alicia' } }, null, 2),
  );
  expect(modal.getByLabelText('SuspectExtendedInfo JSON')).toHaveProperty(
    'value',
    JSON.stringify({ ...createSuspectExtendedInfo(suspect.id), description: 'New description' }, null, 2),
  );
  expect(updateCore).toHaveBeenCalledTimes(1);
  expect(updateExtended).toHaveBeenCalledTimes(1);
});

it.each([
  ['Prompt', 'prompt'],
  ['Description', 'description'],
  ['Animal', 'animal'],
  ['Occupation', 'occupation'],
  ['Ethnicity', 'ethnicity'],
])('creates extended info with the suspect ID when editing %s', (label, key) => {
  const { updateExtended, updateCore } = setup();
  const input = screen.getByPlaceholderText(label);
  expect(updateExtended).not.toHaveBeenCalled();
  fireEvent.blur(input);
  expect(updateExtended).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'New value' } });
  fireEvent.blur(input);
  expect(updateExtended).toHaveBeenCalledExactlyOnceWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, [key]: 'New value', tags: [] }),
  );
  expect(updateCore).not.toHaveBeenCalled();
});

it('creates only current extended-info fields and retains earlier text edits', () => {
  const { updateExtended, updateCore } = setup();
  const description = screen.getByPlaceholderText('Description');
  fireEvent.change(description, { target: { value: 'A careful investigator' } });
  fireEvent.blur(description);
  expect(updateExtended).toHaveBeenCalledExactlyOnceWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, description: 'A careful investigator' }),
  );
  const created = updateExtended.mock.lastCall?.[1];
  expect(created).not.toHaveProperty('sexualOrientation');
  expect(created).not.toHaveProperty('economicClass');
  expect(created).not.toHaveProperty('educationLevel');
  const occupation = screen.getByPlaceholderText('Occupation');
  fireEvent.change(occupation, { target: { value: 'Detective' } });
  fireEvent.blur(occupation);
  expect(updateExtended).toHaveBeenLastCalledWith(
    suspect.id,
    expect.objectContaining({
      id: suspect.id,
      description: 'A careful investigator',
      occupation: 'Detective',
    }),
  );
  expect(updateCore).not.toHaveBeenCalled();
});

it('hides deprecated controls and excludes legacy values from description prompts without deleting them', async () => {
  const existing = {
    ...createSuspectExtendedInfo(suspect.id),
    prompt: 'A detective in a coat',
    sexualOrientation: 'legacy-orientation',
    economicClass: 'legacy-class',
    educationLevel: 'legacy-education',
  };
  const { updateExtended, user } = setup({ [suspect.id]: existing });
  expect(screen.queryByText('Sexual Orientation')).toBeNull();
  expect(screen.queryByText('Economic Class')).toBeNull();
  expect(screen.queryByText('Education Level')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Copy description prompt' }));
  expect(mocks.copy).toHaveBeenCalledExactlyOnceWith(
    'This one is: "The detective" Here is some info about the character: A detective in a coat',
  );
  const occupation = screen.getByPlaceholderText('Occupation');
  fireEvent.change(occupation, { target: { value: 'Detective' } });
  fireEvent.blur(occupation);
  expect(updateExtended).toHaveBeenCalledExactlyOnceWith(suspect.id, {
    ...existing,
    occupation: 'Detective',
  });
});

it('creates extended info when adding a tag in the drawer', async () => {
  const { updateExtended, user } = setup();
  const tags = screen.getByRole('combobox', { name: 'Tags' });
  await user.type(tags, 'observant');
  await user.click(await screen.findByText('observant', { selector: '.ant-select-item-option-content' }));
  expect(updateExtended).toHaveBeenCalledExactlyOnceWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, tags: ['observant'] }),
  );
});

it('creates extended info with the suspect ID when adding partial JSON', async () => {
  const { updateExtended, user } = setup();
  await user.click(screen.getByRole('button', { name: /Add$/ }));
  fireEvent.change(screen.getByPlaceholderText('Paste JSON partial data here'), {
    target: { value: '{"occupation":"Detective","tags":["observant"]}' },
  });
  await user.click(screen.getByRole('button', { name: /OK/ }));
  expect(updateExtended).toHaveBeenCalledExactlyOnceWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, occupation: 'Detective', tags: ['observant'] }),
  );
});

it.each(['sexualOrientation', 'economicClass', 'educationLevel'])(
  'rejects the deprecated field %s in partial JSON',
  async (field) => {
    const { updateExtended, user } = setup();
    await user.click(screen.getByRole('button', { name: /Add$/ }));
    fireEvent.change(screen.getByPlaceholderText('Paste JSON partial data here'), {
      target: { value: JSON.stringify({ [field]: 'legacy-value' }) },
    });
    expect(screen.getByText(`Error: Invalid keys found: ${field}`)).toBeTruthy();
    expect(screen.getByRole('button', { name: /OK/ }).hasAttribute('disabled')).toBe(true);
    expect(updateExtended).not.toHaveBeenCalled();
  },
);

it('provides a missing extended-info record to inference with its suspect ID', async () => {
  const { updateExtended, user } = setup();
  expect(mocks.infer).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: /Infer fields from Testimonies/ }));
  expect(mocks.infer).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: suspect.id, tags: [] }));
  expect(updateExtended).toHaveBeenCalledExactlyOnceWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, mbti: 'INTJ', zodiacSign: 'aries', alignment: 'lawful-good' }),
  );
});

it('preserves existing extended info and unknown fields when editing and clearing text', () => {
  const existing: SuspectExtendedInfoData & { legacyNote: string } = {
    id: suspect.id,
    prompt: 'A detective in a coat',
    description: 'A careful investigator',
    animal: 'fox',
    occupation: 'detective',
    mbti: 'INTJ',
    zodiacSign: 'aries',
    alignment: 'lawful-good',
    ethnicity: '',
    tags: ['observant'],
    legacyNote: 'Keep this field',
  };
  const snapshot = structuredClone(existing);
  const { updateExtended, updateCore } = setup({ [suspect.id]: existing });
  const occupation = screen.getByPlaceholderText('Occupation');
  fireEvent.change(occupation, { target: { value: 'Painter' } });
  fireEvent.blur(occupation);
  expect(updateExtended).toHaveBeenLastCalledWith(suspect.id, { ...existing, occupation: 'Painter' });
  const prompt = screen.getByPlaceholderText('Prompt');
  fireEvent.change(prompt, { target: { value: '' } });
  fireEvent.blur(prompt);
  expect(updateExtended).toHaveBeenLastCalledWith(suspect.id, {
    ...existing,
    occupation: 'Painter',
    prompt: '',
  });
  expect(existing).toEqual(snapshot);
  expect(updateCore).not.toHaveBeenCalled();
});
