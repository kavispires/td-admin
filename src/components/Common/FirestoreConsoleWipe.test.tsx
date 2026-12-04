import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { FirestoreConsoleWipe } from './FirestoreConsoleWipe';

type ConfirmationProps = {
  onConfirm: () => Promise<unknown> | undefined;
  title: string;
  description: string;
  disabled: boolean;
  okButtonProps: { danger: boolean; disabled: boolean };
  children?: ReactNode;
};
const mocks = vi.hoisted(() => ({
  confirm: vi.fn<(props: ConfirmationProps) => void>(),
  mutate: vi.fn(),
  pending: false,
}));
vi.mock('@hooks/useWipeFirebaseDoc', () => ({
  useWipeFirebaseDoc: () => ({ mutateAsync: mocks.mutate, isPending: mocks.pending }),
}));
vi.mock('@hooks/useBaseUrl', () => ({
  useFirestoreConsoleUrl: () => ({ getConsoleUrl: (path: string) => `https://console.invalid/${path}` }),
}));
vi.mock('antd', async (importOriginal) => ({
  ...(await importOriginal<typeof import('antd')>()),
  Popconfirm: (props: ConfirmationProps) => {
    mocks.confirm(props);
    return props.children;
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
  mocks.mutate.mockResolvedValue(undefined);
});

it.each([
  { disabled: true, pending: false },
  { disabled: false, pending: true },
])('keeps console navigation but blocks confirmation when %o', ({ disabled, pending }) => {
  mocks.pending = pending;
  const html = renderToStaticMarkup(
    createElement(FirestoreConsoleWipe, {
      path: 'tdr',
      docId: 'items',
      disabled,
    }),
  );
  expect(html).toContain('href="https://console.invalid/tdr/items"');
  const confirmation = mocks.confirm.mock.calls[0][0];
  expect(confirmation.disabled).toBe(true);
  expect(confirmation.okButtonProps).toMatchObject({ danger: true, disabled: true });
  confirmation.onConfirm();
  expect(mocks.mutate).not.toHaveBeenCalled();
});

it('retains the document-specific confirmation and deployment warning before wiping', async () => {
  renderToStaticMarkup(createElement(FirestoreConsoleWipe, { path: 'tdr', docId: 'crimeVictims' }));
  expect(mocks.mutate).not.toHaveBeenCalled();
  const confirmation = mocks.confirm.mock.calls[0][0];
  expect(confirmation.title).toContain('tdr/crimeVictims');
  expect(confirmation.description).toContain('downloaded to td-resources and deployed');
  await confirmation.onConfirm();
  expect(mocks.mutate).toHaveBeenCalledOnce();
});
