import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
  type OnModuleInit
} from "@nestjs/common";
import { createReadStream } from "node:fs";
import { lstat, mkdir, open, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { diskStorage, type StorageEngine } from "multer";
import { catchError, concatMap, from, map, mergeMap, throwError, type Observable } from "rxjs";

const ownedFilePattern =
  /^taskedin-upload-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.tmp$/i;
const defaultMaxAgeSeconds = 3_600;

export interface UploadedTempMediaFile {
  originalname: string;
  mimetype: string;
  path: string;
  size: number;
}

export interface MediaUploadTempConfig {
  directory: string;
  maxAgeMs: number;
}

export function resolveMediaUploadTempConfig(
  environment: Readonly<Record<string, string | undefined>> = process.env
): MediaUploadTempConfig {
  const configuredDirectory = environment.MEDIA_UPLOAD_TEMP_DIR?.trim();
  const configuredMaxAge = Number(
    environment.MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS ?? defaultMaxAgeSeconds
  );
  return {
    directory: resolve(configuredDirectory || join(tmpdir(), "taskedin-media-upload-tmp")),
    maxAgeMs: configuredMaxAge * 1000
  };
}

export function createMediaUploadTempFileName(): string {
  return `taskedin-upload-${randomUUID()}.tmp`;
}

function assertOwnedPath(path: string, directory: string): string {
  const root = resolve(directory);
  const filePath = resolve(path);
  const relation = relative(root, filePath);
  if (
    !relation ||
    isAbsolute(relation) ||
    relation.startsWith("..") ||
    relation !== basename(relation) ||
    !ownedFilePattern.test(relation)
  ) {
    throw new Error("Invalid media upload temporary file.");
  }
  return filePath;
}

export async function ensureMediaUploadTempDirectory(directory: string): Promise<void> {
  await mkdir(resolve(directory), { recursive: true, mode: 0o700 });
}

export function createMediaUploadStorage(
  environment: Readonly<Record<string, string | undefined>> = process.env
): StorageEngine {
  const { directory } = resolveMediaUploadTempConfig(environment);
  return diskStorage({
    destination: (_request, _file, callback) => {
      void ensureMediaUploadTempDirectory(directory).then(
        () => callback(null, directory),
        (error: unknown) =>
          callback(error instanceof Error ? error : new Error("Upload failed."), "")
      );
    },
    filename: (_request, _file, callback) => callback(null, createMediaUploadTempFileName())
  });
}

export async function verifyMediaUploadTempFile(
  file: Pick<UploadedTempMediaFile, "path" | "size">,
  directory = resolveMediaUploadTempConfig().directory
): Promise<{ path: string; size: number }> {
  const path = assertOwnedPath(file.path, directory);
  const metadata = await lstat(path);
  if (!metadata.isFile()) throw new Error("Invalid media upload temporary file.");
  if (metadata.size !== file.size) throw new Error("Media upload temporary file size mismatch.");
  return { path, size: metadata.size };
}

export async function readMediaUploadPrefix(
  path: string,
  length: number,
  directory = resolveMediaUploadTempConfig().directory
): Promise<Buffer> {
  if (!Number.isSafeInteger(length) || length < 1 || length > 4_096) {
    throw new Error("Invalid media upload prefix length.");
  }
  const ownedPath = assertOwnedPath(path, directory);
  const handle = await open(ownedPath, "r");
  try {
    const target = Buffer.alloc(length);
    const { bytesRead } = await handle.read(target, 0, length, 0);
    return target.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

export async function readBoundedMediaUpload(
  path: string,
  maxBytes: number,
  directory = resolveMediaUploadTempConfig().directory
): Promise<Buffer> {
  const ownedPath = assertOwnedPath(path, directory);
  const metadata = await stat(ownedPath);
  if (!metadata.isFile() || metadata.size > maxBytes) {
    throw new Error("Media upload exceeds the bounded read limit.");
  }
  return readFile(ownedPath);
}

export function streamMediaUpload(
  path: string,
  directory = resolveMediaUploadTempConfig().directory
) {
  return createReadStream(assertOwnedPath(path, directory));
}

export async function removeMediaUploadTempFile(
  path: string,
  directory = resolveMediaUploadTempConfig().directory
): Promise<void> {
  await rm(assertOwnedPath(path, directory), { force: true });
}

export async function cleanupStaleMediaUploadFiles({
  directory,
  maxAgeMs,
  now = Date.now()
}: MediaUploadTempConfig & { now?: number }): Promise<void> {
  await ensureMediaUploadTempDirectory(directory);
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !ownedFilePattern.test(entry.name)) continue;
    const path = join(directory, entry.name);
    const metadata = await stat(path);
    if (now - metadata.mtimeMs <= maxAgeMs) continue;
    await rm(path, { force: true });
  }
}

@Injectable()
export class MediaUploadTempLifecycle implements OnModuleInit {
  async onModuleInit(): Promise<void> {
    await cleanupStaleMediaUploadFiles(resolveMediaUploadTempConfig());
  }
}

@Injectable()
export class MediaUploadCleanupInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<{ file?: UploadedTempMediaFile }>();
    const cleanup = () =>
      request.file?.path
        ? removeMediaUploadTempFile(request.file.path).catch(() => undefined)
        : Promise.resolve();

    return next.handle().pipe(
      concatMap((value) => from(cleanup()).pipe(map(() => value))),
      catchError((error: unknown) => from(cleanup()).pipe(mergeMap(() => throwError(() => error))))
    );
  }
}
