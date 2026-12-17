import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { backupReceipt } from "./system-backup-status.mjs";

test("operator receipt verifies a paired set and omits backup paths and contents", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "system-backup-fixture-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const dir = join(root, "20261201T010000Z");
  await mkdir(dir);
  await mkdir(join(root, "unrelated"));
  const checksums = [];
  for (const name of [
    "database.dump",
    "media.tar",
    "metadata.json",
    "runtime-images.tsv",
    "release-manifest.json"
  ]) {
    const body = "fixture-" + name;
    await writeFile(join(dir, name), body);
    checksums.push(createHash("sha256").update(body).digest("hex") + "  " + name);
  }
  await writeFile(join(dir, "checksums.sha256"), checksums.join("\n"));
  assert.equal((await backupReceipt(root, true)).items[0].complete, false);
  await writeFile(join(dir, "COMPLETE"), "taskedin-staging-paired-backup-v1\n");
  assert.equal((await backupReceipt(root)).items[0].verified, null);
  const output = await backupReceipt(root, true);
  assert.deepEqual(output.items, [
    { at: "2026-12-01T01:00:00.000Z", database: 21, media: 17, complete: true, verified: true }
  ]);
  assert.doesNotMatch(JSON.stringify(output), /fixture|media\.tar|database\.dump/);
  await writeFile(join(dir, "media.tar"), "corrupted");
  assert.equal((await backupReceipt(root, true)).items[0].verified, false);
  await assert.rejects(backupReceipt("relative"));
});
