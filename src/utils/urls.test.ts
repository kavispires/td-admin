import { describe, expect, it } from 'vitest';
import { buildAssetUrl, buildFirestoreConsoleUrl, encodeFirestorePath } from './urls';

describe('asset URL construction', () => {
  it('normalizes join boundaries without damaging protocols or nested paths', () => {
    expect(
      buildAssetUrl({ baseUrl: 'https://assets.invalid/root///', folder: '/resources//' }, '/cards/en.json/'),
    ).toBe('https://assets.invalid/root/resources/cards/en.json');
  });

  it.each([
    { baseUrl: undefined, folder: 'resources' },
    { baseUrl: 'https://private.invalid', folder: ' ' },
  ])('reports only the missing configuration label', (configuration) => {
    expect(() => buildAssetUrl(configuration, 'items.json')).toThrow('Missing required URL configuration');
    expect(() => buildAssetUrl(configuration, 'items.json')).not.toThrow('https://private.invalid');
  });
});

describe('Firestore console URL construction', () => {
  it('preserves segment encoding and console separators', () => {
    expect(
      buildFirestoreConsoleUrl(
        {
          consoleUrl: 'https://console.invalid/',
          projectId: '/project/',
          databasePath: '/firestore/data/',
        },
        '/tdr/a b/#?/',
      ),
    ).toBe('https://console.invalid/project/firestore/data~2Ftdr~2Fa%20b~2F%23%3F');
    expect(encodeFirestorePath('')).toBe('');
  });

  it('requires console settings only when building console URLs', () => {
    expect(buildAssetUrl({ baseUrl: 'https://assets.invalid', folder: 'resources' }, 'items.json')).toBe(
      'https://assets.invalid/resources/items.json',
    );
    expect(() =>
      buildFirestoreConsoleUrl({ consoleUrl: undefined, projectId: 'private', databasePath: 'data' }),
    ).toThrow('Firestore console URL');
  });
});
