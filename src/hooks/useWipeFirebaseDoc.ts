import { firestore } from '@services/firebase';
import { firestoreDocKey } from '@services/firestoreQueryKeys';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { wait } from '@utils/time';
import { App } from 'antd';
import { doc, setDoc } from 'firebase/firestore';

/**
 * Empties a staging document and refreshes its matching Firestore query.
 */
export function useWipeFirebaseDoc({
  path,
  docId,
  onSuccess,
}: {
  path: string;
  docId: string;
  onSuccess?: () => void;
}) {
  const { notification } = App.useApp();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!path || (!path.includes('tdr') && !path.includes('testimonies'))) {
        throw new Error('This hook should only be used for wiping documents in the tdr/testimonies path');
      }
      if (!docId) {
        throw new Error('Document ID is required');
      }
      const docRef = doc(firestore, path, docId);
      console.log(`Wiping document at ${path}/${docId}`);
      await wait(1000);

      return setDoc(docRef, {});
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: firestoreDocKey(path, docId), exact: true });
      notification.success({
        title: `Document ${path}/${docId} wiped successfully`,
      });
      onSuccess?.();
    },
    onError: (error: Error) => {
      console.error('Error wiping document:', error);
      notification.error({
        title: `Failed to wipe document ${path}/${docId}`,
        description: error.message,
      });
    },
  });
}
