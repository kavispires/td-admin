import { firestore } from '@services/firebase';
import { firestoreDocKey } from '@services/firestoreQueryKeys';
import { type QueryKey, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { format } from 'date-fns/format';
import { doc, getDoc } from 'firebase/firestore';

export function getDocQueryFunction<TQueryFnData>(path: string, docId: string) {
  return async () => {
    console.log(
      `%cQuerying ${path}/${docId} from firestore: ${format(new Date(), 'yyyy/MM/dd HH:mm')}`,
      'color: #f0f',
    );
    const docRef = doc(firestore, `${path}/${docId}`);
    const querySnapshot = await getDoc(docRef);
    return (querySnapshot.data() ?? {}) as TQueryFnData;
  };
}

export function useGetFirestoreDoc<TQueryFnData, TData = TQueryFnData>(
  path: string,
  docId: string,
  options?: Omit<UseQueryOptions<any, Error, TData, QueryKey>, 'queryKey'>,
) {
  return useQuery<TQueryFnData, Error, TData, QueryKey>({
    queryKey: firestoreDocKey(path, docId),
    queryFn: getDocQueryFunction<TQueryFnData>(path, docId),
    ...options,
  });
}
