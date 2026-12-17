import { describe, expect, it } from "vitest";

import { appDownloadTrackingUrl } from "./app-download";

describe("appDownloadTrackingUrl", () => {
  it("builds one stable non-localized tracking URL from a trailing-slash site origin", () => {
    expect(
      appDownloadTrackingUrl("https://taskedin.example/", "11111111-1111-4111-8111-111111111111")
    ).toBe("https://taskedin.example/app-download/11111111-1111-4111-8111-111111111111");
  });
});
