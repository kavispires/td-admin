import { type ComponentProps, createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DownloadButton } from './DownloadButton';

type Props = ComponentProps<typeof DownloadButton>;
type Menu = { onClick: () => void };
type ModalProps = {
  onOk: () => void;
  onCancel: () => void;
  okButtonProps: { disabled: boolean };
  children?: ReactNode;
};
const mocks = vi.hoisted(() => ({
  slots: [] as unknown[],
  cursor: 0,
  effects: [] as (() => void)[],
  buttons: vi.fn<(props: { onClick?: () => Promise<void>; disabled?: boolean }) => void>(),
  dropdown: vi.fn<(props: { disabled?: boolean; menu: Menu }) => void>(),
  modal: vi.fn<(props: ModalProps) => void>(),
  fields: vi.fn<(props: { onChange: (selection: string[][]) => void }) => void>(),
  download: vi.fn(),
  error: vi.fn(),
  alert: vi.fn<(props: { type: string; title: string }) => void>(),
}));

vi.mock('@utils/json', () => ({ downloadObjectAsFile: mocks.download }));
vi.mock('@ant-design/icons', () => ({ CheckSquareOutlined: () => null, DownOutlined: () => null }));
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useState: <T,>(initial: T | (() => T)) => {
    const index = mocks.cursor++;
    if (!(index in mocks.slots)) {
      mocks.slots[index] = typeof initial === 'function' ? (initial as () => T)() : initial;
    }
    return [
      mocks.slots[index],
      (next: T) => {
        mocks.slots[index] = next;
      },
    ];
  },
  useRef: <T,>(initial: T) => {
    const index = mocks.cursor++;
    if (!(index in mocks.slots)) mocks.slots[index] = { current: initial };
    return mocks.slots[index];
  },
  useEffect: (effect: () => void) => {
    const index = mocks.cursor++;
    if (!(index in mocks.slots)) {
      mocks.slots[index] = true;
      mocks.effects.push(effect);
    }
  },
}));
vi.mock('antd', () => {
  const children = ({ children }: { children?: ReactNode }) => children;
  return {
    App: { useApp: () => ({ notification: { error: mocks.error } }) },
    Space: { Compact: children },
    Badge: () => null,
    Spin: () => null,
    Alert: (props: Parameters<typeof mocks.alert>[0]) => {
      mocks.alert(props);
      return null;
    },
    Button: (props: Parameters<typeof mocks.buttons>[0]) => {
      mocks.buttons(props);
      return null;
    },
    Dropdown: (props: Parameters<typeof mocks.dropdown>[0] & { children?: ReactNode }) => {
      mocks.dropdown(props);
      return props.children;
    },
    Modal: (props: ModalProps) => {
      mocks.modal(props);
      return props.children;
    },
    Cascader: (props: Parameters<typeof mocks.fields>[0]) => {
      mocks.fields(props);
      return null;
    },
  };
});

function render(props: Props) {
  mocks.cursor = 0;
  mocks.buttons.mockClear();
  renderToStaticMarkup(createElement(DownloadButton, props));
}

async function prepareSelective(props: Props) {
  render(props);
  mocks.dropdown.mock.calls.at(-1)?.[0].menu.onClick();
  render(props);
  mocks.effects.splice(0).forEach((effect) => {
    effect();
  });
  await vi.waitFor(() => {
    render(props);
    expect(mocks.modal.mock.calls.at(-1)?.[0].okButtonProps.disabled).toBe(true);
    expect(mocks.fields).toHaveBeenCalled();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.slots.length = 0;
  mocks.effects.length = 0;
});

describe('DownloadButton', () => {
  it.each([
    { entry: { value: 1 } },
    Promise.resolve({ entry: { value: 1 } }),
    () => ({ entry: { value: 1 } }),
    async () => ({ entry: { value: 1 } }),
  ])('resolves supported data sources before downloading', async (data) => {
    render({ data, fileName: 'resource.json' });
    await mocks.buttons.mock.calls[0][0].onClick?.();
    expect(mocks.download).toHaveBeenCalledExactlyOnceWith({ entry: { value: 1 } }, 'resource.json');
  });

  it.each([{ disabled: true }, { loading: true }])('blocks both actions for %o', async (state) => {
    const props = { data: vi.fn(), fileName: 'blocked.json', ...state };
    render(props);
    expect(mocks.buttons.mock.calls.every(([button]) => button.disabled)).toBe(true);
    expect(mocks.dropdown.mock.calls.at(-1)?.[0].disabled).toBe(true);
    await mocks.buttons.mock.calls[0][0].onClick?.();
    mocks.dropdown.mock.calls.at(-1)?.[0].menu.onClick();
    render(props);
    expect(props.data).not.toHaveBeenCalled();
    expect(mocks.modal).not.toHaveBeenCalled();
  });

  it.each([
    () => {
      throw new Error('Invalid source');
    },
    async () => {
      throw new Error('Invalid source');
    },
  ])('notifies preparation errors without a file and permits a retry', async (data) => {
    const props = { data, fileName: 'failed.json' };
    render(props);
    await mocks.buttons.mock.calls[0][0].onClick?.();
    expect(mocks.error).toHaveBeenCalledWith(expect.objectContaining({ description: 'Invalid source' }));
    expect(mocks.download).not.toHaveBeenCalled();
    render({ ...props, data: {} });
    expect(mocks.buttons.mock.calls[0][0].disabled).toBeFalsy();
    await mocks.buttons.mock.calls[0][0].onClick?.();
    expect(mocks.download).toHaveBeenCalledOnce();
  });

  it('prevents duplicate downloads and discards a pending download if editing starts', async () => {
    let resolve: (value: PlainObject) => void = () => {
      throw new Error('Source was not started');
    };
    const data = new Promise<PlainObject>((done) => {
      resolve = done;
    });
    const props = { data, fileName: 'resource.json' };
    render(props);
    const onClick = mocks.buttons.mock.calls[0][0].onClick;
    const pending = onClick?.();
    await onClick?.();
    render({ ...props, disabled: true });
    resolve({ entry: 1 });
    await pending;
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it('requires fields and rechecks parent availability before selective confirmation', async () => {
    const props = { data: { one: { id: 'one', name: 'One' } }, fileName: 'resource.json' };
    await prepareSelective(props);
    mocks.modal.mock.calls.at(-1)?.[0].onOk();
    expect(mocks.download).not.toHaveBeenCalled();
    mocks.fields.mock.calls.at(-1)?.[0].onChange([['id']]);
    render(props);
    mocks.modal.mock.calls.at(-1)?.[0].onOk();
    expect(mocks.download).toHaveBeenCalledWith({ one: { id: 'one' } }, 'resource-selective.json');
    mocks.download.mockClear();
    render({ ...props, disabled: true });
    mocks.modal.mock.calls.at(-1)?.[0].onOk();
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it.each([
    { data: {}, title: 'No data available', type: 'info' },
    { data: { one: 'not a dictionary' }, title: 'Data is not in a dictionary format', type: 'warning' },
    {
      data: async () => {
        throw new Error('Cannot prepare');
      },
      title: 'Cannot prepare',
      type: 'error',
    },
  ])('blocks selective downloads with $type feedback', async ({ data, title, type }) => {
    const props = { data, fileName: 'resource.json' };
    render(props);
    mocks.dropdown.mock.calls.at(-1)?.[0].menu.onClick();
    render(props);
    mocks.effects.splice(0).forEach((effect) => {
      effect();
    });
    await vi.waitFor(() => {
      render(props);
      expect(mocks.alert).toHaveBeenCalledWith(
        expect.objectContaining({ type, title: expect.stringContaining(title) }),
      );
    });
    expect(mocks.modal.mock.calls.at(-1)?.[0].okButtonProps.disabled).toBe(true);
    mocks.modal.mock.calls.at(-1)?.[0].onOk();
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it('prepares current data and resets selection for a new selective session with the same filename', async () => {
    const data = vi.fn().mockResolvedValue({ old: { id: 'old' } });
    await prepareSelective({ data, fileName: 'resource.json' });
    mocks.fields.mock.calls.at(-1)?.[0].onChange([['id']]);
    mocks.modal.mock.calls.at(-1)?.[0].onCancel();
    // A fresh mount models the next modal session; no cache is shared between sessions.
    mocks.slots.length = 0;
    mocks.fields.mockClear();
    data.mockResolvedValue({ fresh: { name: 'New' } });
    const props = { data, fileName: 'resource.json' };
    await prepareSelective(props);
    expect(data).toHaveBeenCalledTimes(2);
    mocks.modal.mock.calls.at(-1)?.[0].onOk();
    expect(mocks.download).not.toHaveBeenCalled();
    mocks.fields.mock.calls.at(-1)?.[0].onChange([['name']]);
    render(props);
    mocks.modal.mock.calls.at(-1)?.[0].onOk();
    expect(mocks.download).toHaveBeenCalledWith({ fresh: { name: 'New' } }, 'resource-selective.json');
  });
});
