# TD Admin

## Published resources

Resource hooks share URL-keyed raw JSON caches through `src/utils/resource.ts`. Keep consumer
transformations in React Query's `select` so serialized resources remain unchanged in the cache.
Requests check HTTP status and forward cancellation signals; invalid JSON is an error, not empty data.

Resource Converter reads its selection from the URL, supports up to three unique resources, and
requires every source to load successfully before exporting. Rows must be objects; native word
libraries can still load string arrays through `useLoadWordLibrary`. Dual-language resources and
already-suffixed filenames do not receive another language suffix.

Asset and Firestore console URL builders are in `src/utils/urls.ts`. Their public hooks validate only
the configuration needed by the requested library or console, and normalize slash boundaries.

## URL state and pagination

Use `useQueryParams().addParams` for all fields changed by one action. Repeated `addParam` calls are
not queued by React Router. Updates preserve unrelated parameters and browser history; pass
`{ replace: true }` as the final options argument when correcting invalid state. Missing initial
defaults are installed together using replacement.

Grid/table pagination accepts positive finite integer URL values. Pass `isReady: false` while rows
or totals are loading so deep-linked pages are not clamped against temporary empty data. Page-size
changes update page and size together. `resetter` changes reset the page after mount, while browser
Back/Forward restores historical selections. Embedded single-record preview tables hide pagination
so they cannot clamp a listing's page.

`useTableExpandableRows` owns its expansion state. Omit `maxExpandedRows` for unlimited expansion,
or supply a positive finite integer to retain only the newest expanded rows. Controlled/default
expansion options, including expand-all without row data, are not supported.
