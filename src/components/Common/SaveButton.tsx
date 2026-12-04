import { SaveOutlined } from '@ant-design/icons';
import { setSaveOwnerPending } from '@store/globalSave';
import { Button, type ButtonProps } from 'antd';
import { useEffect, useId } from 'react';
import { useTimeoutFn } from 'react-use';

type SaveButtonProps = {
  /** Whether this editor has unsaved local edits. */
  isDirty: boolean;
  /** Optional change marker that restarts the autosave countdown. */
  dirt?: string | number;
  /** Submit the editor's current snapshot. */
  onSave: (args?: unknown) => void;
  /** Whether this editor already has a save in progress. */
  isSaving: boolean;
  /** Autosave delay in milliseconds, defaulting to ten minutes. */
  interval?: number;
} & Omit<ButtonProps, 'icon' | 'type' | 'danger' | 'onClick' | 'loading'>;

export function SaveButton({
  isDirty,
  onSave,
  isSaving,
  dirt,
  interval = 10 * 60 * 1000,
  children,
  disabled,
  ...buttonProps
}: SaveButtonProps) {
  const owner = useId();
  const [, cancel, reset] = useTimeoutFn(() => {
    if (isDirty && !isSaving && !disabled) {
      onSave();
    }
  }, interval);

  // biome-ignore lint/correctness/useExhaustiveDependencies: dirt intentionally restarts the autosave countdown
  useEffect(() => {
    if (isDirty) {
      reset();
    } else {
      cancel();
    }
  }, [isDirty, reset, cancel, dirt]);

  useEffect(() => {
    setSaveOwnerPending(owner, isDirty);
    return () => setSaveOwnerPending(owner, false);
  }, [owner, isDirty]);

  return (
    <Button
      {...buttonProps}
      block
      danger
      disabled={disabled || !isDirty || isSaving}
      icon={<SaveOutlined />}
      loading={isSaving}
      onClick={() => {
        if (isDirty && !isSaving && !disabled) onSave();
      }}
      size="large"
      type="primary"
    >
      {children ?? 'Save'}
    </Button>
  );
}
