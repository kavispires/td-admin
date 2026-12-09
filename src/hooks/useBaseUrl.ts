import { buildAssetUrl, buildFirestoreConsoleUrl, encodeFirestorePath } from '@utils/urls';
import { useMemo } from 'react';

export function useBaseUrl(library: 'images' | 'images-decks' | 'sprites' | 'resources' | 'classic') {
  return useMemo(() => {
    const baseUrl = import.meta.env.VITE__TD_BASE_URL;
    const folders = {
      images: import.meta.env.VITE__TD_IMAGES,
      'images-decks': import.meta.env.VITE__TD_IMAGES_DECKS,
      sprites: import.meta.env.VITE__TD_SPRITES,
      resources: import.meta.env.VITE__TD_RESOURCES,
      classic: import.meta.env.VITE__TD_CLASSIC,
    };
    const folder = folders[library];
    const config = { baseUrl, folder };
    buildAssetUrl(config);
    return { baseUrl, getUrl: (path: string) => buildAssetUrl(config, path) };
  }, [library]);
}

export function useFirestoreConsoleUrl() {
  return useMemo(() => {
    const config = {
      consoleUrl: import.meta.env.VITE__FIRESTORE_URL,
      projectId: import.meta.env.VITE__FIREBASE_PROJECT_ID,
      databasePath: import.meta.env.VITE__FIRESTORE_PATH,
    };
    return {
      baseConsoleUrl: buildFirestoreConsoleUrl(config),
      getConsoleUrl: (path: string) => buildFirestoreConsoleUrl(config, path),
      encodeFirestorePath,
    };
  }, []);
}
