import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  findRuntimeSeedAssetFailures,
  requiredPublicDesignRuntimeRoles
} from "./verify-runtime-seed-assets.mjs";

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function fixture() {
  const assetRoot = await mkdtemp(join(tmpdir(), "taskedin-runtime-seed-"));
  const filesRoot = join(assetRoot, "files");
  await mkdir(filesRoot);
  const bytes = Buffer.from("runtime-seed-asset");
  const checksum = sha256(bytes);
  const file = `files/${checksum}.png`;
  await writeFile(join(assetRoot, file), bytes);
  const entry = {
    file,
    format: "png",
    byteSize: bytes.byteLength,
    checksumSha256: checksum,
    category: "asset",
    runtimeStatus: "selected-local-seed",
    runtimeRole: "role-a"
  };
  await writeFile(
    join(assetRoot, "manifest.json"),
    JSON.stringify({ schemaVersion: 1, entries: [entry] })
  );
  return { assetRoot, bytes, checksum, entry };
}

test("accepts a complete checksum-addressed runtime asset bundle", async (context) => {
  const { assetRoot } = await fixture();
  context.after(() => rm(assetRoot, { force: true, recursive: true }));

  assert.deepEqual(
    await findRuntimeSeedAssetFailures({ assetRoot, requiredRuntimeRoles: ["role-a"] }),
    []
  );
});

test("accepts checksum-addressed responsive variants and treats them as referenced", async (context) => {
  const { assetRoot, entry } = await fixture();
  context.after(() => rm(assetRoot, { force: true, recursive: true }));
  const variantBytes = Buffer.from("runtime-responsive-variant");
  const variantChecksum = sha256(variantBytes);
  const variantFile = `files/${variantChecksum}.webp`;
  await writeFile(join(assetRoot, variantFile), variantBytes);
  await writeFile(
    join(assetRoot, "manifest.json"),
    JSON.stringify({
      schemaVersion: 1,
      entries: [
        {
          ...entry,
          variants: [
            {
              file: variantFile,
              format: "webp",
              byteSize: variantBytes.byteLength,
              checksumSha256: variantChecksum,
              height: 400,
              width: 400
            }
          ]
        }
      ]
    })
  );

  assert.deepEqual(
    await findRuntimeSeedAssetFailures({ assetRoot, requiredRuntimeRoles: ["role-a"] }),
    []
  );
});

test("allows every generated Home use-case card role", () => {
  assert.deepEqual(
    requiredPublicDesignRuntimeRoles.filter((role) => role.startsWith("home-use-case-card-")),
    [
      "home-use-case-card-1",
      "home-use-case-card-2",
      "home-use-case-card-3",
      "home-use-case-card-4",
      "home-use-case-card-5",
      "home-use-case-card-6"
    ]
  );
});

test("allows the generated Saudi popup illustration role", () => {
  assert.ok(requiredPublicDesignRuntimeRoles.includes("popup-saudi-night-city"));
});

test("rejects checksum drift", async (context) => {
  const { assetRoot, checksum } = await fixture();
  context.after(() => rm(assetRoot, { force: true, recursive: true }));
  await writeFile(join(assetRoot, "files", `${checksum}.png`), "changed");

  const failures = await findRuntimeSeedAssetFailures({
    assetRoot,
    requiredRuntimeRoles: ["role-a"]
  });
  assert.ok(failures.some((failure) => /checksum mismatch/i.test(failure)));
});

test("rejects manifest traversal paths before reading them", async (context) => {
  const { assetRoot, entry } = await fixture();
  context.after(() => rm(assetRoot, { force: true, recursive: true }));
  await writeFile(
    join(assetRoot, "manifest.json"),
    JSON.stringify({ schemaVersion: 1, entries: [{ ...entry, file: "../outside.png" }] })
  );

  const failures = await findRuntimeSeedAssetFailures({
    assetRoot,
    requiredRuntimeRoles: ["role-a"]
  });
  assert.ok(failures.some((failure) => /beneath the runtime asset root/i.test(failure)));
});

test("rejects duplicate runtime roles", async (context) => {
  const { assetRoot, entry } = await fixture();
  context.after(() => rm(assetRoot, { force: true, recursive: true }));
  await writeFile(
    join(assetRoot, "manifest.json"),
    JSON.stringify({ schemaVersion: 1, entries: [entry, { ...entry }] })
  );

  const failures = await findRuntimeSeedAssetFailures({
    assetRoot,
    requiredRuntimeRoles: ["role-a"]
  });
  assert.ok(failures.some((failure) => /duplicate runtime role/i.test(failure)));
});

test("rejects files that are not referenced by the runtime manifest", async (context) => {
  const { assetRoot } = await fixture();
  context.after(() => rm(assetRoot, { force: true, recursive: true }));
  await writeFile(join(assetRoot, "files", "unreferenced.png"), "unused");

  const failures = await findRuntimeSeedAssetFailures({
    assetRoot,
    requiredRuntimeRoles: ["role-a"]
  });
  assert.ok(failures.some((failure) => /unreferenced runtime asset/i.test(failure)));
});
