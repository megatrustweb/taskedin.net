import { defaultMaintenanceBlock, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MaintenanceBlock } from "./maintenance-block";
import { remainingParts } from "./maintenance-countdown.client";

const serverTime = Date.parse("2028-01-01T00:00:00.000Z");
const returnAt = "2028-01-02T02:03:04.000Z";
const base = { theme: defaultPublicTheme, media: [], language: "ar" as const };

describe("maintenance presentation", () => {
  it("keeps the legacy setting useful without JavaScript or a timer", () => {
    const html = renderToStaticMarkup(<MaintenanceBlock data={base} serverTime={serverTime} />);
    expect(html).toContain('dir="rtl"');
    expect(html).toContain(defaultMaintenanceBlock.titleAr);
    expect(html).toContain(defaultMaintenanceBlock.retryLabelAr);
    expect(html).not.toContain('role="timer"');
  });
  it("server renders only the selected language and a stable UTC fallback for a future estimate", () => {
    const maintenanceBlock = {
      ...defaultMaintenanceBlock,
      titleEn: "Release\nin progress",
      showRetry: false,
      showCountdown: true,
      returnAt
    };
    const data = { ...base, language: "en" as const, siteSettings: { maintenanceBlock } };
    const html = renderToStaticMarkup(<MaintenanceBlock data={data} serverTime={serverTime} />);
    expect(html).toContain('dir="ltr"');
    expect(html).toContain("Release");
    expect(html).not.toContain(defaultMaintenanceBlock.titleAr);
    expect(html).not.toContain("<form");
    expect(html).toContain('role="timer"');
    expect(html).toContain(returnAt);
    expect(html).toContain(" UTC");
    const after = renderToStaticMarkup(
      <MaintenanceBlock data={data} serverTime={Date.parse(returnAt)} />
    );
    expect(after).toContain("Release");
    expect(after).not.toContain('role="timer"');
    expect(after).not.toContain(returnAt);
  });
  it("rounds up partial seconds and stops at the target without negative digits", () => {
    const end = Date.parse(returnAt);
    expect(remainingParts(end, serverTime)).toEqual(["01", "02", "03", "04"]);
    expect(remainingParts(end, end - 1)).toEqual(["00", "00", "00", "01"]);
    expect(remainingParts(end, end)).toBeNull();
    expect(remainingParts(end, end + 1000)).toBeNull();
    expect(remainingParts(Number.NaN, end)).toBeNull();
  });
});
