import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const appleBadgeUrl = new URL(
  "../../../public/brand/store-badges/download-on-the-app-store.svg",
  import.meta.url
);
const googleBadgeUrl = new URL(
  "../../../public/brand/store-badges/get-it-on-google-play.png",
  import.meta.url
);

describe("official mobile-showcase store badge assets", () => {
  it("self-hosts the Apple-provided SVG without executable or remote content", () => {
    expect(existsSync(appleBadgeUrl)).toBe(true);

    const svg = existsSync(appleBadgeUrl) ? readFileSync(appleBadgeUrl, "utf8") : "";
    expect(svg).toContain('<svg id="livetype"');
    expect(svg).not.toMatch(/<script|javascript:|(?:href|xlink:href)\s*=/i);
  });

  it("self-hosts the current Google-provided PNG without transforming it", () => {
    expect(existsSync(googleBadgeUrl)).toBe(true);

    const png = existsSync(googleBadgeUrl) ? readFileSync(googleBadgeUrl) : Buffer.alloc(24);
    expect(png.subarray(0, 8)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
    expect(png.readUInt32BE(16)).toBe(646);
    expect(png.readUInt32BE(20)).toBe(250);
  });
});
