import { stat, statfs } from "node:fs/promises";
import { type MediaStorage } from "@taskedin/media";
import type { PrismaService } from "../database/prisma.service.js";
import { resolveLocalMediaFilePath, resolveLocalMediaPaths } from "../media/local-media-paths.js";

export async function storageReport(db: PrismaService, storage: MediaStorage, provider: string) {
  const [grouped, state, available] = await Promise.all([
    db.mediaFile.groupBy({
      by: ["storageProvider", "mimeType"],
      where: { deletedAt: null },
      _count: true,
      _sum: { fileSize: true }
    }),
    storage.probe?.().then(
      () => "ready",
      () => "unavailable"
    ) ?? "unknown",
    provider === "local"
      ? statfs(resolveLocalMediaPaths().uploadRoot)
          .then((f) => f.bavail * f.bsize)
          .catch(() => null)
      : null
  ]);
  const groups = grouped.map((g) => ({
    provider: g.storageProvider,
    mime: g.mimeType,
    files: g._count,
    bytes: g._sum.fileSize ?? 0
  }));
  return { state, provider, available, groups };
}

export async function inspectMedia(db: PrismaService, storage: MediaStorage, after?: string) {
  const rows = await db.mediaFile.findMany({
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      storageKey: true,
      fileSize: true,
      storageProvider: true
    },
    where: { deletedAt: null, ...(after ? { id: { gt: after } } : {}) },
    orderBy: { id: "asc" },
    take: 21
  });
  const next = rows.length > 20 ? rows[19]?.id : null;
  const items = [];
  for (let index = 0; index < Math.min(20, rows.length); index += 5) {
    items.push(
      ...(await Promise.all(
        rows.slice(index, index + 5).map(async (row) => {
          const { id, fileName, fileSize, mimeType } = row;
          let state: string;
          try {
            let bytes: number | null | undefined;
            if (row.storageProvider === "LOCAL_PLACEHOLDER") {
              const path = resolveLocalMediaFilePath(row.storageKey);
              bytes = path
                ? await stat(path)
                    .then((f) => (f.isFile() ? f.size : null))
                    .catch((error) => {
                      if (error.code === "ENOENT") return null;
                      throw error;
                    })
                : undefined;
            } else if (process.env.STORAGE_PROVIDER === "s3")
              bytes = await storage.size?.(row.storageKey);
            state =
              bytes === null
                ? "missing"
                : bytes === undefined
                  ? "unknown"
                  : bytes !== fileSize
                    ? "mismatch"
                    : "ready";
          } catch {
            state = "unknown";
          }
          return { id, fileName, fileSize, mimeType, state };
        })
      ))
    );
  }
  return { items, next };
}
