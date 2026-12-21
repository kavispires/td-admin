// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { afterEach, expect, it, vi } from 'vitest';
import { DailyArchiveExport } from './DailyArchiveExport';

const mocks = vi.hoisted(() => ({
  readDailyArchiveDocuments: vi.fn(),
  readDailyArchiveFolder: vi.fn(),
  writeDailyArchiveFiles: vi.fn(),
}));

vi.mock('./utils/dailyArchiveIO', () => mocks);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it('previews changes without writing and requires confirmation after any necessary renames', async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const directory = { name: 'archive' };
  vi.stubGlobal('showDirectoryPicker', vi.fn().mockResolvedValue(directory));
  const old = 'daily-archive-portais-magicos.json';
  const current = 'daily-archive-portais-100.json';
  const renamedFiles = new Map([[current, '{}']]);
  mocks.readDailyArchiveFolder
    .mockResolvedValueOnce(new Map([[old, '{}']]))
    .mockResolvedValueOnce(renamedFiles);
  const id = '2024-05-01';
  const puzzle = { id, number: 1, type: 'portais' };
  mocks.readDailyArchiveDocuments.mockResolvedValue({
    documents: new Map([[id, { challenges: { portais: puzzle } }]]),
    missing: [],
  });
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <DailyArchiveExport />
    </ConfigProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Update local Daily archive' }));
  fireEvent.change(screen.getByLabelText('Published through'), { target: { value: id } });
  fireEvent.click(screen.getByRole('button', { name: 'Choose folder and preview' }));
  await screen.findByText(`${old} to ${current}`);
  const apply = screen.getByRole('button', { name: 'Write archive files' });
  expect(apply.hasAttribute('disabled')).toBe(true);
  expect(mocks.writeDailyArchiveFiles).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Choose folder and preview' }));
  await waitFor(() => expect(apply.hasAttribute('disabled')).toBe(false));
  fireEvent.click(apply);
  const cancel = await screen.findByRole('button', { name: 'Cancel' });
  fireEvent.click(cancel);
  expect(mocks.writeDailyArchiveFiles).not.toHaveBeenCalled();
  fireEvent.click(apply);
  fireEvent.click(await screen.findByRole('button', { name: 'OK' }));
  await screen.findByText('Updated 1 local archive files.');
  expect(mocks.writeDailyArchiveFiles).toHaveBeenCalledExactlyOnceWith(
    directory,
    renamedFiles,
    new Map([[current, { content: `${JSON.stringify({ 1: puzzle }, null, 2)}\n`, count: 1 }]]),
  );
});
