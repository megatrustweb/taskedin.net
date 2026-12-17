# Media package

`@taskedin/media` provides local and S3-compatible object storage. It owns storage configuration, safe relative keys, URL encoding, and the `MediaStorage.put/read/delete` abstraction. The API owns upload authorization, MIME/size/signature policy, folders, usages, metadata persistence, and image editing.

## Storage boundary

```mermaid
flowchart LR
    File[Validated input] --> Factory[Storage adapter]
    Factory --> Local[Local file]
    Factory --> S3[Object store]
    Local --> Metadata[Key and public URL]
    S3 --> Metadata
    Metadata --> API[API persists media record]
```

The public URL and private storage key serve different purposes. For a missing file, compare the record, backing bytes and gateway mapping in that order. See [delivery checks](../../docs/technical/media.md#diagnose-a-missing-file).

| Source                                | Responsibility                                                        |
| ------------------------------------- | --------------------------------------------------------------------- |
| `src/index.ts`                        | Public exports and small development-policy types/values              |
| `src/storage/types.ts`                | Storage input/result and adapter interfaces                           |
| `src/storage/config.ts`, `factory.ts` | Environment configuration and adapter construction                    |
| `src/storage/local-media-storage.ts`  | Bounded-root filesystem storage, exact streamed length, and safe keys |
| `src/storage/s3-media-storage.ts`     | S3-compatible object operations                                       |
| `src/storage/public-base-url.ts`      | Validated HTTP(S)/root-relative public base                           |

`put` accepts bytes or a stream with a declared content length. Local storage metadata uses the historical Prisma enum `LOCAL_PLACEHOLDER`, including real stored files; do not infer object absence from that enum. Browser URLs may remain `/uploads` while server-only storage configuration points at a private service.

```sh
corepack pnpm --filter @taskedin/media build
corepack pnpm --filter @taskedin/media lint
corepack pnpm --filter @taskedin/media typecheck
corepack pnpm --filter @taskedin/media test
corepack pnpm --filter @taskedin/media test:integration:minio
```

The last command needs explicitly configured isolated MinIO test storage. `dev` is a TypeScript watcher; build uses `--noEmit`. Do not use an integration test bucket containing retained CMS content.

Read [Media Library and upload flow](../../docs/technical/media.md), [configuration](../../docs/technical/configuration.md), and [backup/restore](../../docs/technical/operations.md). Storage credentials, uploaded bytes, temporary files, and backups remain outside source and release bundles.
