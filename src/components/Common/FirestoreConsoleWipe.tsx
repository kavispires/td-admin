import { DeleteOutlined, FireOutlined } from '@ant-design/icons';
import { useWipeFirebaseDoc } from '@hooks/useWipeFirebaseDoc';
import { Button, Divider, Flex, Popconfirm } from 'antd';
import { FirestoreConsoleLink } from './FirestoreConsoleLink';

type FirestoreConsoleWipeProps = {
  /** Firestore collection containing the staging document. */
  path: string;
  /** Document to open and empty after confirmation. */
  docId: string;
  /** Label for the console link. */
  label?: string;
  /** Whether wiping is unavailable; console navigation remains available. */
  disabled?: boolean;
};

export function FirestoreConsoleWipe({ path, docId, label, disabled }: FirestoreConsoleWipeProps) {
  const mutation = useWipeFirebaseDoc({ path, docId });
  const unavailable = disabled || mutation.isPending;

  return (
    <Flex
      align="center"
      gap={8}
    >
      <FirestoreConsoleLink
        label={label}
        path={`${path}/${docId}`}
      />
      <Divider orientation="vertical" />
      <Popconfirm
        cancelText="No, don't wipe it"
        description="You should only do this if it has been downloaded to td-resources and deployed"
        disabled={unavailable}
        icon={<DeleteOutlined />}
        okButtonProps={{ danger: true, disabled: unavailable }}
        okText="Yes, wipe it"
        onConfirm={() => {
          if (!unavailable) return mutation.mutateAsync();
        }}
        placement="topRight"
        title={`Are you sure to wipe the document: ${path}/${docId}?`}
      >
        <Button
          aria-label={`Wipe ${path}/${docId}`}
          danger
          disabled={unavailable}
          loading={mutation.isPending}
          size="small"
        >
          <FireOutlined />
        </Button>
      </Popconfirm>
    </Flex>
  );
}
