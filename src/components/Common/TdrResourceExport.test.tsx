import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TdrResourceExport } from './TdrResourceExport';

const mocks = vi.hoisted(() => ({ download: vi.fn(), wipe: vi.fn() }));
vi.mock('./DownloadButton', () => ({
  DownloadButton: (props: unknown) => {
    mocks.download(props);
    return null;
  },
}));
vi.mock('./FirestoreConsoleWipe', () => ({
  FirestoreConsoleWipe: (props: unknown) => {
    mocks.wipe(props);
    return null;
  },
}));

beforeEach(() => vi.clearAllMocks());

describe('staging export controls', () => {
  it.each([
    { isReady: false, isDirty: false, isSaving: false, disabled: true },
    { isReady: true, isDirty: true, isSaving: false, disabled: true },
    { isReady: true, isDirty: false, isSaving: true, disabled: true },
    { isReady: true, isDirty: false, isSaving: false, disabled: false },
  ])('pairs matching controls with availability $disabled for %o', ({ disabled, ...state }) => {
    const props: ComponentProps<typeof TdrResourceExport> = {
      ...state,
      docId: 'items',
      data: {},
      fileName: 'items.json',
    };
    renderToStaticMarkup(createElement(TdrResourceExport, props));
    expect(mocks.download).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'items.json',
        data: {},
        disabled,
      }),
    );
    expect(mocks.wipe).toHaveBeenCalledWith({ path: 'tdr', docId: 'items', disabled });
  });
});
