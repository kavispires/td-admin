// @vitest-environment jsdom
import { globalSaveStore } from '@store/globalSave';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ButtonHTMLAttributes } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SaveButton } from './SaveButton';

vi.mock('@ant-design/icons', () => ({ SaveOutlined: () => null }));
vi.mock('antd', () => ({
  Button: ({ children, disabled, onClick }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  ),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('editor save ownership', () => {
  it('keeps protection while any editor is dirty and removes it when the last editor unmounts', () => {
    const onSave = vi.fn();
    const view = render(
      <>
        <SaveButton
          isDirty
          isSaving={false}
          onSave={onSave}
        >
          First
        </SaveButton>
        <SaveButton
          isDirty={false}
          isSaving={false}
          onSave={onSave}
        >
          Second
        </SaveButton>
      </>,
    );
    expect(globalSaveStore.state.pendingSave).toBe(true);
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    view.rerender(
      <>
        <SaveButton
          isDirty={false}
          isSaving={false}
          onSave={onSave}
        >
          First
        </SaveButton>
        <SaveButton
          isDirty
          isSaving
          onSave={onSave}
        >
          Second
        </SaveButton>
      </>,
    );
    expect(globalSaveStore.state.pendingSave).toBe(true);
    view.unmount();
    expect(globalSaveStore.state.pendingSave).toBe(false);
    const cleanEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanEvent);
    expect(cleanEvent.defaultPrevented).toBe(false);
  });

  it('does not allow a clean sibling to clear edits made during another snapshot save', () => {
    const onSave = vi.fn();
    const view = render(
      <>
        <SaveButton
          isDirty
          isSaving
          onSave={onSave}
        >
          First
        </SaveButton>
        <SaveButton
          isDirty
          isSaving={false}
          onSave={onSave}
        >
          Second
        </SaveButton>
      </>,
    );
    view.rerender(
      <>
        <SaveButton
          isDirty
          isSaving={false}
          onSave={onSave}
        >
          First
        </SaveButton>
        <SaveButton
          isDirty={false}
          isSaving={false}
          onSave={onSave}
        >
          Second
        </SaveButton>
      </>,
    );
    expect(globalSaveStore.state.pendingSave).toBe(true);
    expect(Object.keys(globalSaveStore.state.dirtyOwners)).toHaveLength(1);
  });

  it('retains the ten-minute countdown but blocks manual and automatic overlapping saves', () => {
    vi.useFakeTimers();
    const onSave = vi.fn();
    const view = render(
      <SaveButton
        isDirty
        isSaving
        onSave={onSave}
      >
        Save
      </SaveButton>,
    );
    fireEvent.click(screen.getByText('Save'));
    act(() => vi.advanceTimersByTime(10 * 60 * 1000));
    expect(onSave).not.toHaveBeenCalled();
    view.rerender(
      <SaveButton
        dirt={1}
        isDirty
        isSaving={false}
        onSave={onSave}
      >
        Save
      </SaveButton>,
    );
    act(() => vi.advanceTimersByTime(10 * 60 * 1000 - 1));
    expect(onSave).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onSave).toHaveBeenCalledOnce();
  });
});
