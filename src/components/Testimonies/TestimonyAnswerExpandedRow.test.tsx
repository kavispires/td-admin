// @vitest-environment jsdom

import { makeSuspect } from '@components/Daily/utils/games/daily-builders.test-utils';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { afterEach, expect, it, vi } from 'vitest';
import { TestimonyAnswerExpandedRow } from './TestimonyAnswerExpandedRow';

vi.mock('@hooks/useQueryParams', () => ({
  useQueryParams: () => ({ queryParams: new URLSearchParams(), is: (key: string) => key === 'enableBatch' }),
}));
vi.mock('@hooks/useCardWidth', () => ({ useCardWidth: () => [100, undefined] }));
vi.mock('@hooks/useTDResource', () => ({
  useTDResource: (name: string) => {
    expect(name).toBe('suspects-extended-info');
    return {
      data: {
        'us-1': { tags: ['clever', 'athletic'] },
        'us-2': { tags: ['clever'] },
        'us-3': { tags: ['clever', 'athletic'] },
      },
      isSuccess: true,
    };
  },
}));
vi.mock('@components/Suspects/SuspectImageCard', () => ({ SuspectImageCard: () => null }));
vi.mock('./PopoverStrongAnswers', () => ({ PopoverStrongAnswers: () => null }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function chooseTag(tag: string) {
  const [picker] = screen.getAllByRole('combobox', { name: 'Select suspects by tags' });
  fireEvent.mouseDown(picker);
  fireEvent.change(picker, { target: { value: tag.slice(0, 3) } });
  const option = await screen.findByText(tag, { selector: '.ant-select-item-option-content' });
  fireEvent.click(option);
}

it('searches published tags and narrows batch selection to eligible suspects with every selected tag', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <TestimonyAnswerExpandedRow
        addEntryToUpdate={vi.fn()}
        answers={{ 'us-3': [4] }}
        statement="A statement"
        suspects={{
          'us-1': { ...makeSuspect('us-1'), gender: 'male' },
          'us-2': { ...makeSuspect('us-2'), gender: 'female' },
          'us-3': makeSuspect('us-3'),
          'us-4': makeSuspect('us-4'),
        }}
        testimonyId="ts-1"
      />
    </ConfigProvider>,
  );

  await chooseTag('clever');
  expect(screen.getAllByText('Selected 002')).toHaveLength(2);
  const [female] = screen.getAllByRole('checkbox', { name: 'Female' });
  fireEvent.click(female);
  expect(screen.getAllByText('Selected 001')).toHaveLength(2);
  await chooseTag('athletic');
  expect(screen.getAllByText('Selected 000')).toHaveLength(2);
  fireEvent.click(female);
  expect(screen.getAllByText('Selected 001')).toHaveLength(2);
  fireEvent.click(screen.getAllByRole('button', { name: 'Clear' })[0]);
  expect(screen.getAllByText('Selected 000')).toHaveLength(2);
});
