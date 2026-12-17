import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { requiredPublicDesignRuntimeRoles } from "./verify-runtime-seed-assets.mjs";
import { restoreLocalSeedMedia } from "./restore-local-seed-media.mjs";

async function fixture(context) {
  const repositoryRoot = await mkdtemp(join(tmpdir(), "taskedin-media-restore-"));
  context.after(() => rm(repositoryRoot, { recursive: true, force: true }));
  const assetRoot = join(repositoryRoot, "packages/database/prisma/seed/assets/public-design");
  const bytes = Buffer.from("approved local seed image");
  const checksum = createHash("sha256").update(bytes).digest("hex");
  const fileName = `${checksum}.png`;
  const variantBytes = Buffer.from("approved responsive seed image");
  const variantChecksum = createHash("sha256").update(variantBytes).digest("hex");
  const variantFileName = `${variantChecksum}.webp`;
  await mkdir(join(assetRoot, "files"), { recursive: true });
  await writeFile(join(assetRoot, "files", fileName), bytes);
  await writeFile(join(assetRoot, "files", variantFileName), variantBytes);
  await writeFile(
    join(assetRoot, "manifest.json"),
    JSON.stringify({
      schemaVersion: 1,
      entries: [
        {
          file: `files/${fileName}`,
          format: "png",
          byteSize: bytes.length,
          checksumSha256: checksum,
          runtimeStatus: "selected-local-seed",
          runtimeRole: requiredPublicDesignRuntimeRoles[0],
          runtimeAliases: requiredPublicDesignRuntimeRoles.slice(1),
          variants: [
            {
              file: `files/${variantFileName}`,
              format: "webp",
              byteSize: variantBytes.length,
              checksumSha256: variantChecksum,
              height: 400,
              width: 400
            }
          ]
        }
      ]
    })
  );
  return { repositoryRoot, assetRoot, bytes, fileName, variantBytes, variantFileName };
}

test("restores bundled files into the configured directory and survives repeated startup", async (context) => {
  const { repositoryRoot, bytes, fileName, variantBytes, variantFileName } = await fixture(context);
  const environment = { APP_ENV: "local", MEDIA_LOCAL_UPLOAD_DIR: "saved-media" };
  const options = { repositoryRoot, environment };
  assert.deepEqual(await restoreLocalSeedMedia(options), { restored: 2, existing: 0 });
  const destination = join(repositoryRoot, "saved-media/public-design", fileName);
  assert.deepEqual(await readFile(destination), bytes);
  assert.deepEqual(
    await readFile(join(repositoryRoot, "saved-media/public-design", variantFileName)),
    variantBytes
  );
  assert.deepEqual(await restoreLocalSeedMedia(options), { restored: 0, existing: 2 });
  assert.deepEqual(await readFile(destination), bytes);
});

test("preserves existing edited bytes and unrelated uploads", async (context) => {
  const { repositoryRoot, fileName } = await fixture(context);
  const destination = join(repositoryRoot, "uploads/public-design");
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, fileName), "editor replacement");
  await writeFile(join(destination, "uploaded.png"), "staff upload");
  await restoreLocalSeedMedia({ repositoryRoot, environment: { APP_ENV: "development" } });
  assert.equal(await readFile(join(destination, fileName), "utf8"), "editor replacement");
  assert.equal(await readFile(join(destination, "uploaded.png"), "utf8"), "staff upload");
});

test("rejects corrupted source assets before creating runtime files", async (context) => {
  const { repositoryRoot, assetRoot, fileName } = await fixture(context);
  await writeFile(join(assetRoot, "files", fileName), "corrupted bytes");
  await assert.rejects(
    restoreLocalSeedMedia({ repositoryRoot, environment: { APP_ENV: "local" } }),
    /checksum mismatch/
  );
  await assert.rejects(readFile(join(repositoryRoot, "uploads/public-design", fileName)), {
    code: "ENOENT"
  });
});

test("does not restore media in staging, production, or unknown environments", async (context) => {
  const { repositoryRoot, fileName } = await fixture(context);
  for (const environment of [
    { APP_ENV: "staging" },
    { APP_ENV: "production" },
    { APP_ENV: "typo" },
    { APP_ENV: "local", NODE_ENV: "production" }
  ]) {
    assert.deepEqual(await restoreLocalSeedMedia({ repositoryRoot, environment }), {
      restored: 0,
      existing: 0,
      skipped: true
    });
  }
  await assert.rejects(readFile(join(repositoryRoot, "uploads/public-design", fileName)), {
    code: "ENOENT"
  });
});
