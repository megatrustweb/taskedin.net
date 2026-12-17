import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AppDownloadMetricsView } from "./app-download-metrics-panel";

describe("AppDownloadMetricsView", () => {
  it("renders loading and unavailable-context states", () => {
    expect(renderToStaticMarkup(<AppDownloadMetricsView state={{ kind: "loading" }} />)).toContain(
      "Loading scan metrics"
    );
    expect(
      renderToStaticMarkup(
        <AppDownloadMetricsView state={{ kind: "ready", metrics: { available: false } }} />
      )
    ).toContain("Metrics are unavailable for this block context");
  });

  it("renders an explicit zero state without editable controls", () => {
    const markup = renderToStaticMarkup(
      <AppDownloadMetricsView
        state={{
          kind: "ready",
          metrics: {
            available: true,
            totalScans: 0,
            iosScans: 0,
            androidScans: 0,
            otherScans: 0,
            lastScannedAt: null
          }
        }}
      />
    );

    expect(markup).toContain("No scans recorded yet");
    expect(markup).toContain("Never");
    expect(markup).not.toMatch(/<(input|select|textarea)/);
  });

  it("formats populated counters and the last scan for the selected locale", () => {
    const scannedAt = "2026-09-28T10:30:00.000Z";
    const locale = "ar-EG";
    const markup = renderToStaticMarkup(
      <AppDownloadMetricsView
        locale={locale}
        state={{
          kind: "ready",
          metrics: {
            available: true,
            totalScans: 12_345,
            iosScans: 4_000,
            androidScans: 8_000,
            otherScans: 345,
            lastScannedAt: scannedAt
          }
        }}
      />
    );

    expect(markup).toContain(new Intl.NumberFormat(locale).format(12_345));
    expect(markup).toContain(
      new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(scannedAt)
      )
    );
    expect(markup).toContain("iOS");
    expect(markup).toContain("Android");
    expect(markup).toContain("Other");
  });

  it("renders an error with an explicit retry action", () => {
    const markup = renderToStaticMarkup(
      <AppDownloadMetricsView
        onRetry={vi.fn()}
        state={{ kind: "error", message: "Metrics request failed." }}
      />
    );

    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Metrics request failed.");
    expect(markup).toContain(">Retry<");
  });

  it("renders professional Arabic metric labels and zero-state copy", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AppDownloadMetricsView
          state={{
            kind: "ready",
            metrics: {
              available: true,
              totalScans: 0,
              iosScans: 0,
              androidScans: 0,
              otherScans: 0,
              lastScannedAt: null
            }
          }}
        />
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("إجمالي عمليات المسح");
    expect(markup).toContain("لم تُسجّل أي عمليات مسح بعد");
    expect(markup).toContain("لم يحدث بعد");
  });
});
