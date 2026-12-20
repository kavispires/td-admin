type AssetConfiguration = {
  /** Root URL shared by the asset libraries. */
  baseUrl: string | undefined;
  /** Folder of the requested library. */
  folder: string | undefined;
};

type ConsoleConfiguration = {
  /** Firestore console root URL. */
  consoleUrl: string | undefined;
  /** Firebase project identifier. */
  projectId: string | undefined;
  /** Console database path. */
  databasePath: string | undefined;
};

function required(value: string | undefined, name: string): string {
  if (!value?.trim()) throw new Error(`Missing required URL configuration: ${name}.`);
  return value.trim();
}

function joinUrl(parts: string[]): string {
  return parts
    .map((part, index) => (index === 0 ? part.replace(/\/+$/g, '') : part.replace(/^\/+|\/+$/g, '')))
    .filter(Boolean)
    .join('/');
}

export function buildAssetUrl(config: AssetConfiguration, path = ''): string {
  return joinUrl([required(config.baseUrl, 'base URL'), required(config.folder, 'library folder'), path]);
}

export function encodeFirestorePath(documentPath: string): string {
  const encodedPath = documentPath
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('~2F');
  return encodedPath ? `~2F${encodedPath}` : '';
}

export function buildFirestoreConsoleUrl(config: ConsoleConfiguration, documentPath = ''): string {
  const databasePath = required(config.databasePath, 'Firestore console path').replace(/^\/+|\/+$/g, '');
  return joinUrl([
    required(config.consoleUrl, 'Firestore console URL'),
    required(config.projectId, 'Firebase project ID'),
    databasePath === 'firestore/data' ? 'firestore/databases/-default-/data' : databasePath,
    encodeFirestorePath(documentPath),
  ]);
}
