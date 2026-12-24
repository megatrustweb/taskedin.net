import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { probeNextImages } from "./next-image-probe.mjs";
import { nextApps } from "./sharp-source-contract.mjs";

const apiRequire = createRequire(new URL("../../apps/backend-api/package.json", import.meta.url));
const sharp = apiRequire("sharp");

test("both Next optimizers resize a real PNG using the API Sharp instance", async () => {
  assert.equal(nextApps.length, 2);
  await probeNextImages(sharp);
});

test("the probe rejects Next's successful HTTP fallback to unoptimized input", async () => {
  const fallback = () => ({
    imageOptimizerTransform: async ({ buffer }) => ({
      buffer,
      optimized: false,
      contentType: "image/png"
    })
  });
  await assert.rejects(probeNextImages(sharp, [fallback]), /passed through/);
});

test("the probe decodes optimized bytes instead of trusting the asserted output format", async () => {
  const wrongBytes = () => ({
    getSharp: () => sharp,
    imageOptimizerTransform: async ({ buffer }) => ({
      buffer,
      optimized: true,
      contentType: "image/webp"
    })
  });
  await assert.rejects(probeNextImages(sharp, [wrongBytes]), { code: "ERR_ASSERTION" });
});
