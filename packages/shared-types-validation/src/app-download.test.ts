import { describe, expect, it } from "vitest";

import {
  appDownloadMetricsResponseSchema,
  publicAppDownloadOptionsResponseSchema,
  publicAppDownloadRoutingConfigSchema,
  publicAppDownloadScanResponseSchema
} from "./app-download.ts";

const routingConfig = {
  appStoreExternalLinkKey: "app_store",
  googlePlayExternalLinkKey: "google_play"
};

describe("app download contracts", () => {
  it("accepts only complete safe managed-link routing keys", () => {
    expect(publicAppDownloadRoutingConfigSchema.parse(routingConfig)).toEqual(routingConfig);

    expect(
      publicAppDownloadRoutingConfigSchema.safeParse({
        appStoreExternalLinkKey: "app_store"
      }).success
    ).toBe(false);
    expect(
      publicAppDownloadRoutingConfigSchema.safeParse({
        ...routingConfig,
        googlePlayExternalLinkKey: "Google Play"
      }).success
    ).toBe(false);
    expect(
      publicAppDownloadRoutingConfigSchema.safeParse({
        ...routingConfig,
        appStoreExternalLinkKey: `a${"b".repeat(80)}`
      }).success
    ).toBe(false);
    expect(
      publicAppDownloadRoutingConfigSchema.safeParse({
        ...routingConfig,
        qrCodeUrl: "https://attacker.example"
      }).success
    ).toBe(false);
  });

  it("accepts safe scan and chooser destinations and rejects non-HTTP URLs", () => {
    const scan = {
      platform: "other",
      destinationUrl: null,
      iosUrl: "https://apps.apple.com/example",
      androidUrl: "https://play.google.com/example"
    };
    const options = {
      iosUrl: scan.iosUrl,
      androidUrl: scan.androidUrl
    };

    expect(publicAppDownloadScanResponseSchema.parse(scan)).toEqual(scan);
    expect(publicAppDownloadOptionsResponseSchema.parse(options)).toEqual(options);
    expect(
      publicAppDownloadScanResponseSchema.safeParse({
        ...scan,
        destinationUrl: "javascript:alert(1)"
      }).success
    ).toBe(false);
    expect(
      publicAppDownloadOptionsResponseSchema.safeParse({
        ...options,
        androidUrl: "ftp://play.example/app"
      }).success
    ).toBe(false);
  });

  it("accepts unavailable or valid aggregate metrics and rejects invalid counters", () => {
    expect(appDownloadMetricsResponseSchema.parse({ available: false })).toEqual({
      available: false
    });

    const metrics = {
      available: true,
      totalScans: 4,
      iosScans: 2,
      androidScans: 1,
      otherScans: 1,
      lastScannedAt: "2026-09-28T10:30:00.000Z"
    };
    expect(appDownloadMetricsResponseSchema.parse(metrics)).toEqual(metrics);
    expect(appDownloadMetricsResponseSchema.safeParse({ ...metrics, iosScans: -1 }).success).toBe(
      false
    );
    expect(
      appDownloadMetricsResponseSchema.safeParse({ ...metrics, androidScans: 1.5 }).success
    ).toBe(false);
    expect(
      appDownloadMetricsResponseSchema.safeParse({ ...metrics, lastScannedAt: "yesterday" }).success
    ).toBe(false);
  });
});
