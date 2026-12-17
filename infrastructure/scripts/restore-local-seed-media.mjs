import { constants } from "node:fs";
import { copyFile, lstat, mkdir, readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findRuntimeSeedAssetFailures } from "./verify-runtime-seed-assets.mjs";

export async function restoreLocalSeedMedia({ repositoryRoot, environment = process.env }) {
  const appEnvironment = (environment.APP_ENV ?? environment.NODE_ENV ?? "development")
    .trim()
    .toLowerCase();
  if (
    !["local", "development"].includes(appEnvironment) ||
    environment.NODE_ENV?.trim().toLowerCase() === "production"
  ) {
    return { restored: 0, existing: 0, skipped: true };
  }

  const assetRoot = join(repositoryRoot, "packages/database/prisma/seed/assets/public-design");
  const failures = await findRuntimeSeedAssetFailures({ assetRoot });
  if (failures.length) throw new Error(failures.join("\n"));
  const manifest = JSON.parse(await readFile(join(assetRoot, "manifest.json"), "utf8"));
  const uploadRoot = resolve(
    repositoryRoot,
    environment.MEDIA_LOCAL_UPLOAD_DIR?.trim() || "uploads"
  );
  const destination = join(uploadRoot, "public-design");
  await mkdir(destination, { recursive: true });
  if ((await lstat(destination)).isSymbolicLink()) {
    throw new Error("The local public-design directory must not be a symbolic link.");
  }

  const result = { restored: 0, existing: 0 };
  for (const entry of manifest.entries) {
    for (const asset of [entry, ...(entry.variants ?? [])]) {
      // Exclusive creation preserves edited files and concurrent startup writes.
      try {
        await copyFile(
          join(assetRoot, asset.file),
          join(destination, basename(asset.file)),
          constants.COPYFILE_EXCL
        );
        result.restored += 1;
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        result.existing += 1;
      }
    }
  }
  return result;
}

const entryPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPath === fileURLToPath(import.meta.url)) {
  const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const result = await restoreLocalSeedMedia({ repositoryRoot });
  console.log(
    result.skipped
      ? "Local seed media recovery skipped outside local development."
      : `Local seed media: ${result.restored} restored; ${result.existing} existing files preserved.`
  );
}
