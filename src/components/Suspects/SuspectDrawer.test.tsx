// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SuspectCardData, SuspectExtendedInfoData } from '@types';
import { App, ConfigProvider } from 'antd';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { SuspectDrawer } from './SuspectDrawer';

const mocks = vi.hoisted(() => ({ infer: vi.fn() }));
vi.mock('@hooks/useCopyToClipboardFunction', () => ({
  useCopyToClipboardFunction: () => vi.fn(),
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
    return (
      <SuspectDrawer
        addExtendedInfoEntryToUpdate={(id, entry) => {
          updateExtended(id, entry);
          setEntries((previous) => ({ ...previous, [id]: entry }));
        }}
        addSuspectEntryToUpdate={updateCore}
        personalityOptions={[]}
        suspects={{ [suspect.id]: suspect }}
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

it('creates extended info for radio edits and retains earlier edits', async () => {
  const { updateExtended, updateCore, user } = setup();
  await user.click(screen.getByRole('radio', { name: 'Middle' }));
  expect(updateExtended).toHaveBeenLastCalledWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, economicClass: 'middle' }),
  );
  await user.click(screen.getByRole('radio', { name: 'College' }));
  expect(updateExtended).toHaveBeenLastCalledWith(
    suspect.id,
    expect.objectContaining({ id: suspect.id, economicClass: 'middle', educationLevel: 'college' }),
  );
  await user.click(screen.getByRole('radio', { name: 'Straight' }));
  expect(updateExtended).toHaveBeenLastCalledWith(
    suspect.id,
    expect.objectContaining({
      id: suspect.id,
      economicClass: 'middle',
      educationLevel: 'college',
      sexualOrientation: 'straight',
    }),
  );
  expect(updateCore).not.toHaveBeenCalled();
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
    sexualOrientation: 'straight',
    ethnicity: '',
    economicClass: 'middle',
    educationLevel: 'college',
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
