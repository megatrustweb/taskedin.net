// Run from the backup operator account. Only the JSON receipt goes to the API.
import { lstat, readFile, readdir } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { createReadStream } from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

async function regular(path) {
  const item = await lstat(path).catch(() => null);
  return item?.isFile() ? item.size : 0;
}
async function verify(dir) {
  const checksums = join(dir, "checksums.sha256");
  const bytes = await regular(checksums);
  if (!bytes || bytes > 4096) return false;
  const lines = (await readFile(checksums, "utf8")).split("\n");
  for (const name of [
    "database.dump",
    "media.tar",
    "metadata.json",
    "runtime-images.tsv",
    "release-manifest.json"
  ]) {
    const path = join(dir, name);
    if (!(await regular(path))) return false;
    const hash = createHash("sha256");
    for await (const buffer of createReadStream(path)) hash.update(buffer);
    if (!lines.includes(hash.digest("hex") + "  " + name)) return false;
  }
  return true;
}
export async function backupReceipt(root, check = false) {
  if (!isAbsolute(root) || !(await lstat(root)).isDirectory())
    throw new Error("Supply an absolute backup directory");
  const entries = await readdir(root, { withFileTypes: true });
  const items = [];
  for (const name of entries
    .filter((entry) => entry.isDirectory() && /^\d{8}T\d{6}Z$/.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse()
    .slice(0, 100)) {
    const dir = join(root, name);
    const at = new Date(
      name.replace(/^(....)(..)(..)T(..)(..)(..)Z$/, "$1-$2-$3T$4:$5:$6Z")
    ).toISOString();
    const database = await regular(join(dir, "database.dump")),
      media = await regular(join(dir, "media.tar"));
    const marker = join(dir, "COMPLETE");
    const complete = Boolean(
      database &&
      media &&
      (await regular(marker)) === Buffer.byteLength("taskedin-staging-paired-backup-v1\n") &&
      (await readFile(marker, "utf8")) === "taskedin-staging-paired-backup-v1\n"
    );
    items.push({
      at,
      database,
      media,
      complete,
      verified: check && complete ? await verify(dir) : null
    });
  }
  return {
    checkedAt: new Date().toISOString(),
    items,
    scheduleUtc: process.env.BACKUP_SCHEDULE_UTC || null,
    retention: Number(process.env.BACKUP_RETENTION) || null,
    restoredAt: process.env.BACKUP_LAST_RESTORE_TEST_UTC || null
  };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    console.log(
      JSON.stringify(await backupReceipt(process.argv[2], process.argv[3] === "--verify"))
    );
  } catch {
    console.error("Backup receipt unavailable");
    process.exitCode = 1;
  }
}
