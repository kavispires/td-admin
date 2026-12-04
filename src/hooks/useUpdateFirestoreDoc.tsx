import { firestore } from '@services/firebase';
import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import { type DocumentData, doc, updateDoc } from 'firebase/firestore';

export function updateQueryFunction<TData extends DocumentData>(path: string, docId: string, data: TData) {
  console.log(`%cUpdating ${path}/${docId} from firebase`, 'color: #f00');
  const docRef = doc(firestore, `${path}/${docId}`);
  return updateDoc(docRef, data);
}

export function useUpdateFirestoreDoc<TData extends DocumentData>(
  path: string,
  docId: string,
  options: Omit<UseMutationOptions<void, Error, TData>, 'mutationFn' | 'mutationKey'> = {},
) {
  return useMutation<void, Error, TData>({
    ...options,
    mutationFn: (data) => updateQueryFunction(path, docId, data),
  });
}
