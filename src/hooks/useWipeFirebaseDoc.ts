import { firestore } from '@services/firebase';
import { firestoreDocKey } from '@services/firestoreQueryKeys';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
      if (path !== 'tdr') {
        throw new Error('Only documents in the tdr collection can be wiped');
      }
      if (!docId.trim() || docId.includes('/') || docId === '.' || docId === '..') {
        throw new Error('A single staging document ID is required');
      }
      const docRef = doc(firestore, path, docId);
      console.log(`Wiping document at ${path}/${docId}`);
      await setDoc(docRef, {});
      return { path, docId };
    },
    onSuccess: async ({ path, docId }) => {
      notification.success({
        title: `Document ${path}/${docId} wiped successfully`,
      });
      onSuccess?.();
      const queryKey = firestoreDocKey(path, docId);
      await queryClient.cancelQueries({ queryKey, exact: true });
      queryClient.setQueryData(queryKey, {});
      try {
        await queryClient.invalidateQueries({ queryKey, exact: true }, { throwOnError: true });
      } catch (error) {
        notification.error({
          title: `Document ${path}/${docId} was wiped, but refresh failed`,
          description: error instanceof Error ? error.message : String(error),
        });
      }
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
