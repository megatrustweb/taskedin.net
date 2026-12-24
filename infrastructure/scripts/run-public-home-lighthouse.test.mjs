import assert from "node:assert/strict";
import test from "node:test";

import {
  PUBLIC_BLOG_POST_LIGHTHOUSE_PATH,
  PUBLIC_FEATURE_DETAIL_LIGHTHOUSE_PATH,
  PUBLIC_HOME_LIGHTHOUSE_THRESHOLDS,
  PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS,
  evaluatePublicPageLighthouseReport,
  evaluatePublicHomeLighthouseReport,
  publicHomeLighthouseArguments
} from "./run-public-home-lighthouse.mjs";

test("pins the required Feature Detail and Blog post audit routes", () => {
  assert.equal(PUBLIC_FEATURE_DETAIL_LIGHTHOUSE_PATH, "/features/project-task-management");
  assert.equal(PUBLIC_BLOG_POST_LIGHTHOUSE_PATH, "/blogs/local-validation-readiness");
});

test("uses browser-applied throttling for repeatable local paint measurements", () => {
  const mobileArguments = publicHomeLighthouseArguments({
    lighthouseCli: "lighthouse.js",
    mode: "mobile",
    reportBase: "home-mobile",
    url: "http://localhost:3000/"
  });

  assert.ok(mobileArguments.includes("--throttling-method=devtools"));
  assert.ok(!mobileArguments.includes("--preset=desktop"));
  assert.ok(mobileArguments.some((arg) => arg.endsWith("public-mobile-lighthouse.mjs")));
  const desktop = publicHomeLighthouseArguments({
    lighthouseCli: "lighthouse.js",
    mode: "desktop",
    reportBase: "home-desktop",
    url: "http://localhost:3000/"
  });
  assert.ok(desktop.includes("--preset=desktop"));
  assert.ok(!desktop.some((arg) => arg.startsWith("--config-path")));
});

function lighthouseReport({
  cls,
  documentTransferBytes = 153_600,
  formFactor = "mobile",
  lcp,
  scriptTransferBytes = 204_800,
  tbt = 200
}) {
  return {
    audits: {
      "cumulative-layout-shift": { numericValue: cls },
      "largest-contentful-paint": { numericValue: lcp },
      "network-requests": {
        details: {
          items: [{ resourceType: "Document", transferSize: documentTransferBytes }]
        }
      },
      "resource-summary": {
        details: {
          items: [{ resourceType: "script", transferSize: scriptTransferBytes }]
        }
      },
      "total-blocking-time": { numericValue: tbt }
    },
    configSettings: { formFactor },
    fetchTime: "2026-08-03T12:00:00.000Z",
    finalUrl: "http://localhost:3000/"
  };
}

test("accepts mobile Home results at the approved LCP and CLS boundaries", () => {
  const result = evaluatePublicHomeLighthouseReport(
    lighthouseReport({
      cls: PUBLIC_HOME_LIGHTHOUSE_THRESHOLDS.cls,
      lcp: PUBLIC_HOME_LIGHTHOUSE_THRESHOLDS.lcpMs
    })
  );

  assert.equal(result.passed, true);
  assert.deepEqual(result.failures, []);
  assert.equal(result.metrics.lcpMs, 2_500);
  assert.equal(result.metrics.cls, 0.1);
});

test("accepts every public-page metric at its approved boundary", () => {
  const result = evaluatePublicPageLighthouseReport(
    lighthouseReport({
      cls: PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.cls,
      documentTransferBytes: PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.documentTransferBytes,
      lcp: PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.lcpMs,
      scriptTransferBytes: PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.scriptTransferBytes,
      tbt: PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.tbtMs
    }),
    { pageLabel: "Pricing" }
  );

  assert.equal(result.passed, true);
  assert.deepEqual(result.failures, []);
  assert.deepEqual(result.metrics, {
    cls: 0.1,
    documentTransferBytes: 153_600,
    lcpMs: 2_500,
    scriptTransferBytes: 204_800,
    tbtMs: 200
  });
});

test("rejects each expanded public-page metric immediately above its boundary", () => {
  const cases = [
    ["TBT", { tbt: 200.01 }],
    ["document transfer", { documentTransferBytes: 153_601 }],
    ["script transfer", { scriptTransferBytes: 204_801 }]
  ];

  for (const [label, overrides] of cases) {
    const result = evaluatePublicPageLighthouseReport(
      lighthouseReport({ cls: 0.05, lcp: 2_000, ...overrides }),
      { pageLabel: "Onboarding" }
    );

    assert.equal(result.passed, false, label);
    assert.match(result.failures.join("\n"), new RegExp(`${label}.*Onboarding`, "i"));
  }
});

test("rejects mobile Home LCP above 2500ms", () => {
  const result = evaluatePublicHomeLighthouseReport(lighthouseReport({ cls: 0.05, lcp: 2_500.01 }));

  assert.equal(result.passed, false);
  assert.match(result.failures.join("\n"), /LCP 2500\.01ms exceeds 2500ms/);
});

test("rejects mobile Home CLS above 0.1", () => {
  const result = evaluatePublicHomeLighthouseReport(lighthouseReport({ cls: 0.1001, lcp: 2_000 }));

  assert.equal(result.passed, false);
  assert.match(result.failures.join("\n"), /CLS 0\.1001 exceeds 0\.1/);
});

test("rejects malformed reports instead of silently passing missing metrics", () => {
  const result = evaluatePublicHomeLighthouseReport({
    audits: {},
    configSettings: { formFactor: "mobile" },
    finalUrl: "http://localhost:3000/"
  });

  assert.equal(result.passed, false);
  assert.match(result.failures.join("\n"), /missing a numeric LCP/);
  assert.match(result.failures.join("\n"), /missing a numeric CLS/);
  assert.match(result.failures.join("\n"), /missing a numeric TBT/);
  assert.match(result.failures.join("\n"), /missing a numeric document transfer size/);
  assert.match(result.failures.join("\n"), /missing a numeric script transfer size/);
});

test("labels About performance failures without changing the shared thresholds", () => {
  const result = evaluatePublicHomeLighthouseReport(
    lighthouseReport({ cls: 0.1001, lcp: 2_500.01 }),
    { pageLabel: "About" }
  );

  assert.match(result.failures.join("\n"), /About/);
});

test("labels Onboarding performance failures without changing the shared thresholds", () => {
  const result = evaluatePublicHomeLighthouseReport(
    lighthouseReport({ cls: 0.1001, lcp: 2_500.01 }),
    { pageLabel: "Onboarding" }
  );

  assert.match(result.failures.join("\n"), /Onboarding/);
});

test("labels Feature Detail and Blog Post failures without changing shared thresholds", () => {
  for (const pageLabel of ["Feature Detail", "Blog Post"]) {
    const result = evaluatePublicHomeLighthouseReport(
      lighthouseReport({ cls: 0.1001, lcp: 2_500.01 }),
      { pageLabel }
    );
    assert.match(result.failures.join("\n"), new RegExp(pageLabel));
  }
});
