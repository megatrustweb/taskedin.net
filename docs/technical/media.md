# Media and storage

The Media Library stores file metadata in `MediaFile` and bytes behind the `@taskedin/media` storage interface. Pages, Templates, Blocks, Branding, collection items, campaigns, and managed content reference Media IDs. Public projections expose validated display data and URLs, not storage credentials or filesystem locations.

## Upload and delivery

```mermaid
sequenceDiagram
    participant Editor as Admin
    participant API as Media API
    participant Store as Storage adapter
    participant DB as PostgreSQL
    Editor->>API: Authorized multipart upload
    API->>API: Check policy, bytes and optional scanner
    API->>Store: Write validated object
    Store-->>API: Storage key and delivery URL
    API->>DB: Create metadata record
    alt Database accepts record
        API-->>Editor: Media ID and display fields
    else Persistence fails
        API->>Store: Attempt object cleanup
        API-->>Editor: Safe failure
    end
```

### Diagnose a missing file

1. Inspect the actual URL in the browser. Compare it with the saved Media Library URL and the public API projection. A placeholder without a URL may intentionally have no bytes.
2. In [System → File uploads](system-operations.md#media-controls), check object presence and expected size. Confirm that the selected adapter and environment own those bytes.
3. Request the same approved asset through the public and Admin hosts. Record the response status, MIME type and size. A JSON 404 mentioning a path without `/uploads/` on an API-backed route suggests the gateway removed the prefix. HTML instead of an image can indicate a catch-all page rewrite.
4. Verify the [gateway mapping](production.md#gateway-routing). Match the object key or local file before considering recovery. Avoid changing stored URLs to compensate for a routing error.
5. After correction, check a previously failing image in both applications and exercise the PDF and video paths where used.

## Storage adapters

```ts
interface MediaStorage {
  put(input: PutMediaObjectInput): Promise<StoredMediaObject>;
  read(storageKey: string): Promise<Uint8Array>;
  delete(storageKey: string): Promise<void>;
}
```

`put` accepts either bytes or a stream with an exact content length. The local adapter verifies streamed byte counts, removes partial files on failure, and resolves safe relative keys under its configured root. The S3 adapter uses the same logical keys against a configured bucket. Keys reject absolute paths, traversal segments, and empty path components; public URLs encode each segment.

| Mode          | Configuration                                                          | Persistent data                                                         |
| ------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Local         | `STORAGE_PROVIDER=local`, upload root, public prefix                   | Files under the configured root; staging uses a persistent media volume |
| S3-compatible | Endpoint, region, bucket, credentials, public base, path-style setting | Objects in the configured bucket; development commonly uses MinIO       |

The Prisma storage enum retains `LOCAL_PLACEHOLDER` for the local adapter, including real locally stored bytes. The enum name alone is not a reliable indication that a file is absent. Some starter placeholders have no bytes or public URL, so consumers must validate availability.

Use same-origin `/uploads` for browser URLs. In direct development, Next.js proxies to the private bucket or API upload path. A public URL prefix and a storage endpoint have different responsibilities; do not expose an internal service origin in browser content.

### Local public design images

The public site's [local artwork proxy](../../apps/public-website/src/lib/public-design-proxy.ts) streams ordinary GET and HEAD requests for `/uploads/public-design/<64 lowercase hex characters>.<image extension>` from the configured local MinIO bucket. This restores the public image response headers that the API provides for local files. Next.js external rewrites pass through the storage response without applying the site's header rules.

The branch runs only when `APP_ENV` is `local` or `development` and `MEDIA_PROXY_TARGET` matches the local S3 endpoint and bucket. It sends no credentials and follows no redirects. Matching images use `Cross-Origin-Resource-Policy: cross-origin` and immutable browser caching. Cross-origin reads require an exact origin in `CORS_ORIGINS` and receive no credential grant. An upstream failure returns an empty, non-cacheable response. Queries, byte ranges, ordinary library uploads, API-backed storage and deployed environments retain the existing rewrite path.

## Upload flow

1. A staff request with `media.write` submits multipart field `file` to `/api/v1/media/upload` plus validated metadata.
2. Multer writes to a private temporary location with an overall 100 MiB transport cap.
3. The service checks the MIME policy, category-specific byte limit, selected signatures, and SVG policy before storage.
4. Bytes are written through the storage adapter and a metadata record is created. Failed database persistence attempts remove the newly stored object.
5. Temporary upload cleanup runs through the interceptor and stale-file cleanup controls.

| Policy class             | Current maximum |
| ------------------------ | --------------- |
| Most raster images       | 25 MiB          |
| SVG                      | 5 MiB           |
| Documents, including PDF | 50 MiB          |
| Video                    | 100 MiB         |

Allowed MIME types include common raster formats, SVG, selected video formats, PDF, plain text/CSV, and selected Office/OpenDocument files. The definitive allowlist is in [`media.service.ts`](../../apps/backend-api/src/media/media.service.ts). PNG/JPEG/GIF/WebP/PDF have signature checks. SVG rejects script, foreign objects, inline handlers, and JavaScript URLs. Do not describe this as full malware scanning or comprehensive binary-format validation.

`MEDIA_UPLOAD_TEMP_DIR` should be private and separate from the public upload tree. `MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS` bounds stale cleanup. Staging supplies a bounded temporary filesystem; interrupted uploads must not grow the persistent media volume indefinitely.

## Library operations

The library supports filtered pagination, folder hierarchy, localized alt/title/caption/description fields, categories, bulk actions, usages, and image editing for supported raster formats. Source dimensions and transformed bytes must stay consistent. Use the usage endpoint before destructive work and keep references updated through domain operations.

The library and inline picker share [MediaGrid](../../apps/admin-dashboard/src/components/media/media-grid.tsx). The layout measures the grid's content width and column gap, then chooses a readable column count that minimizes empty cells for the selected page size. A partial page or a single search result keeps the same tracks. Images use containment inside equal previews. Enter or Space selects a focused picker card without changing the behavior of the nested action menu.

Keep the short display filename separate from the storage key and its variants. Use concise localized titles for scanning, describe the visible image in alternative text and explain its Taskedin context in the caption and description. Changing this copy must preserve media IDs, public URLs and derivative keys.

Soft deletion records `deletedAt` and removes the file from normal available-media queries. Permanent deletion removes bytes and metadata subject to service guards. Folder deletion has explicit policies for contents and destinations; it is not equivalent to hiding a folder. Do not delete storage bytes directly to simulate an Admin action.

The metadata-creation endpoint can register a record without a multipart upload. Creating metadata does not prove the object exists. Public renderers and operational checks must still handle missing or invalid media safely.

## Backup and transfer

Back up the database and media together. A database dump without its matching bytes can leave valid IDs pointing at missing objects; a media archive without the matching metadata loses usage and authoring context. The staging paired backup temporarily pauses application writers before producing both members.

The guarded content-sync CLI packages referenced media with size/SHA-256 checks and refuses to overwrite an existing storage key with different bytes. Its current apply path uses a local media directory; it is not a generic S3 target importer. See [Content synchronization](content-synchronization.md) and [Operations](operations.md).

`corepack pnpm local:media:restore` restores missing development seed assets using the local configuration. It is not a server media restore command. Keep runtime media, upload temp files, and backups outside Git and release bundles.

Relevant source: [storage contract](../../packages/media/src/storage/types.ts), [factory/configuration](../../packages/media/src/storage/config.ts), [upload temp handling](../../apps/backend-api/src/media/media-upload-temp.ts), and [media controller](../../apps/backend-api/src/media/media.controller.ts).
