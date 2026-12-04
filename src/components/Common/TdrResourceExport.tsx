import { Flex } from 'antd';
import type { ComponentProps } from 'react';
import { DownloadButton } from './DownloadButton';
import { FirestoreConsoleWipe } from './FirestoreConsoleWipe';

type TdrResourceExportProps = {
  /** Staging document ID within tdr. */
  docId: string;
  /** Whether all data required by this export was successfully loaded. */
  isReady: boolean;
  /** Whether the exported resource has unsaved edits. */
  isDirty: boolean;
  /** Whether the exported resource is being saved. */
  isSaving: boolean;
} & Pick<ComponentProps<typeof DownloadButton>, 'data' | 'fileName' | 'hasNewData' | 'children'>;

export function TdrResourceExport({
  docId,
  isReady,
  isDirty,
  isSaving,
  ...downloadProps
}: TdrResourceExportProps) {
  const disabled = !isReady || isDirty || isSaving;
  return (
    <Flex
      gap={8}
      vertical
    >
      <DownloadButton
        {...downloadProps}
        block
        disabled={disabled}
      />
      <Flex justify="center">
        <FirestoreConsoleWipe
          disabled={disabled}
          docId={docId}
          path="tdr"
        />
      </Flex>
    </Flex>
  );
}
