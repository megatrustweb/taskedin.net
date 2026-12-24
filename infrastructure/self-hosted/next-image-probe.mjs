import assert from "node:assert/strict";
import { nextApps } from "./sharp-source-contract.mjs";

// Exercise the transform used by the pinned Next image route without a
// network request. A successful response can still be an unoptimized PNG.
export async function probeNextImages(sharp, apps = nextApps) {
  const buffer = await sharp({
    create: { width: 24, height: 16, channels: 3, background: "#345678" }
  })
    .png()
    .toBuffer();
  for (const app of apps) {
    const { imageOptimizerTransform, getSharp } = app("next/dist/server/image-optimizer/transform");
    const result = await imageOptimizerTransform(
      { buffer, contentType: "image/png", cacheControl: null, etag: "native-probe" },
      { href: "/brand/taskedin-favicon.png", width: 12, quality: 75, mimeType: "image/webp" },
      { concurrency: 1, timeoutInSeconds: 7 }
    );
    assert.equal(result.optimized, true, "Next.js passed through the original image");
    assert.equal(result.contentType, "image/webp");
    assert.equal(getSharp(), sharp, "Next.js loaded a different Sharp module");
    const metadata = await sharp(result.buffer).metadata();
    assert.deepEqual([metadata.width, metadata.height, metadata.format], [12, 8, "webp"]);
  }
}
