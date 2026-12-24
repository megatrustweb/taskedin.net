# Media and storage

The Media Library stores file metadata in `MediaFile` and bytes behind the `@taskedin/media` storage interface. Pages, Templates, Blocks, Branding, collection items, campaigns, and managed content reference Media IDs. Public projections expose validated display data and URLs, not storage credentials or filesystem locations.

## Upload and delivery

For 1.1.0, follow the [one-time transfer guide](content-release.md) for the private media package. Verify checksums before accepting the imported content.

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

The public site's [local artwork proxy](../../apps/public-website/src/lib/public-design-proxy.ts) streams ordinary GET and HEAD requests for `/uploads/public-design/<64 lowercase hex characters>.<image extension>` and its [named aliases](#filename-changes-and-existing-links) from the configured local MinIO bucket. This restores the public image response headers that the API provides for local files. Next.js external rewrites pass through the storage response without applying the site's header rules.

The branch runs only when `APP_ENV` is `local` or `development` and `MEDIA_PROXY_TARGET` matches the local S3 endpoint and bucket. It sends no credentials and follows no redirects. Matching images use `Cross-Origin-Resource-Policy: cross-origin` and immutable browser caching. Cross-origin reads require an exact origin in `CORS_ORIGINS` and receive no credential grant. An upstream failure returns an empty, non-cacheable response. Queries, byte ranges, ordinary library uploads, API-backed storage and deployed environments retain the existing rewrite path.

## Responsive images and artwork preparation

Before creating an image, identify the real display slots at mobile and desktop widths. Account for the crop, overlaid devices, focal point, text size, safe margins and transparency. Preserve the original master and its source references outside Git. Use a clean high-resolution master for the library, preferably WebP for large generated illustrations. Keep enough pixels for the largest useful display density. Avoid enlarging small originals or repeatedly recompressing an already optimized file. Supply actual dimensions and localized descriptive alt text.

The public site uses the [responsive raster helper](../../apps/public-website/src/lib/responsive-public-raster.ts). It prefers existing CMS variants. For an eligible local PNG, JPEG, WebP or AVIF without variants it offers WebP sizes on demand. The API supplies an `imageRevision` derived from the media record update time. The optimizer reads a named alias such as `/uploads/media/<uuid>/v-<revision>.<ext>` or `/uploads/public-design/<checksum>/v-<revision>.<ext>`. Each alias resolves to the original storage object. A later edit changes the cache key, including a metadata-only edit. Legacy checksum artwork without a revision can still use its original path. Editors keep their current media IDs, source filenames, original URLs and uploaded bytes. No separate derivative records or backfill are required.

The Next optimizer accepts only the configured local paths and formats. The helper skips arbitrary paths, remote URLs, queries, fragments, SVG and unversioned library files. Keep the original as the browser fallback. When changing a slot, update its `sizes` alongside the layout. Keep non-critical images lazy. Check both languages with an empty browser cache, including high-density screens. Inspect the actual selected resource, dimensions, legibility, response type and transferred bytes. A filename alone does not establish efficient delivery.

For Device Hero the two images are visible together. Measure the combined transfer, confirm a single matching preload for the lead device and exclude duplicate full-size requests. Compare the LCP element, timing and layout shift using the same build mode and device profile. Follow the [performance checks](testing.md#performance) and record outstanding budget misses independently of image savings.

### About CTA badges

Each Badge Banner row can use an optional Media Library image in `badges[].iconMediaId`. Both languages share the base image. A [localized image selection](page-builder.md) uses the path `["badges", "<row-id>", "iconMediaId"]`. The CMS validates image references on save. The public banner shows a decorative 19 px image beside the label and falls back to the selected gallery icon or a check mark if the image is unavailable.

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

Use concise localized titles for scanning, describe the visible image in alternative text and explain its Taskedin context in the caption and description. Those fields do not affect file URLs.

### Filename changes and existing links

Saving the Media Library **File name** updates the readable part of the URL in public projections and Admin library responses. The [shared URL helpers](../../packages/shared-types-validation/src/public-url-sanitizers.ts) normalize the name to a bounded, URL-encoded label, retain Arabic letters, and use the stored object's extension. For example, a 320 px WebP derivative of `Team Logo.png` becomes `/uploads/public-design/<checksum>/team-logo-320w.webp`. Regular uploads use `/uploads/media/<uuid>/team-logo.png`. The identifier keeps duplicate filenames independent. Equivalent normalized names can share the same label. A name without usable letters or numbers falls back to the original URL.

Only the two managed path formats receive aliases. External CDN URLs, signed queries, custom paths and missing URLs retain their previous behavior. The database keeps its original URL, media ID, storage key and variant metadata. Existing links, including older names, continue to address the same public object. Renaming does not revoke access to a previous link.

A managed alias adds one display label after the key. Resolve `/uploads/media/<uuid>/<label>.<ext>` to `/uploads/media/<uuid>.<ext>` and `/uploads/public-design/<checksum>/<label>.<ext>` to `/uploads/public-design/<checksum>.<ext>`. A label can be a normalized filename or a revision such as `v-123`. Preserve the original extension, require the exact allowlisted key format and never treat a client-supplied label as a storage key. Keep ordinary upload paths unchanged.

The [same-origin rewrites](../../infrastructure/scripts/same-origin-proxy-config.mjs) and [API static handler](../../apps/backend-api/src/media/local-media-static.ts) resolve the alias without a database lookup or copying bytes. Checksum-based artwork remains eligible for immutable caching. Editable uploads retain their normal revalidation policy. After a rename, check the picker and published page, compare the original and variant bytes on both origins, and test a prior URL. A rollback requires no storage migration.

Soft deletion records `deletedAt` and removes the file from normal available-media queries. Permanent deletion removes bytes and metadata subject to service guards. Folder deletion has explicit policies for contents and destinations; it is not equivalent to hiding a folder. Do not delete storage bytes directly to simulate an Admin action.

The metadata-creation endpoint can register a record without a multipart upload. Creating metadata does not prove the object exists. Public renderers and operational checks must still handle missing or invalid media safely.

## Backup and transfer

Back up the database and media together. A database dump without its matching bytes can leave valid IDs pointing at missing objects; a media archive without the matching metadata loses usage and authoring context. The staging paired backup temporarily pauses application writers before producing both members.

The guarded content-sync CLI packages referenced media with size/SHA-256 checks and refuses to overwrite an existing storage key with different bytes. Its current apply path uses a local media directory; it is not a generic S3 target importer. See [Content synchronization](content-synchronization.md) and [Operations](operations.md).

`corepack pnpm local:media:restore` restores missing development seed assets using the local configuration. It is not a server media restore command. Keep runtime media, upload temp files, and backups outside Git and release bundles.

Relevant source: [storage contract](../../packages/media/src/storage/types.ts), [factory/configuration](../../packages/media/src/storage/config.ts), [upload temp handling](../../apps/backend-api/src/media/media-upload-temp.ts), and [media controller](../../apps/backend-api/src/media/media.controller.ts).
