import { spawn } from "node:child_process";
import console from "node:console";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS = Object.freeze({
  cls: 0.1,
  documentTransferBytes: 153_600,
  lcpMs: 2_500,
  scriptTransferBytes: 204_800,
  tbtMs: 200
});
export const PUBLIC_HOME_LIGHTHOUSE_THRESHOLDS = PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS;
export const PUBLIC_FEATURE_DETAIL_LIGHTHOUSE_PATH = "/features/project-task-management";
export const PUBLIC_BLOG_POST_LIGHTHOUSE_PATH = "/blogs/local-validation-readiness";

const require = createRequire(import.meta.url);
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../..");
const defaultReportDirectory = resolve(repositoryRoot, "tmp/reports/public-pages");

function numericAuditValue(report, auditId) {
  const value = report?.audits?.[auditId]?.numericValue;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function resourceTransferBytes(report, auditId, resourceType) {
  const items = report?.audits?.[auditId]?.details?.items;
  if (!Array.isArray(items)) return null;
  const item = items.find(
    (candidate) =>
      typeof candidate?.resourceType === "string" &&
      candidate.resourceType.toLowerCase() === resourceType.toLowerCase()
  );
  return typeof item?.transferSize === "number" && Number.isFinite(item.transferSize)
    ? item.transferSize
    : null;
}

export function evaluatePublicPageLighthouseReport(report, { pageLabel = "Home" } = {}) {
  const formFactor = report?.configSettings?.formFactor ?? "unknown";
  const lcpMs = numericAuditValue(report, "largest-contentful-paint");
  const cls = numericAuditValue(report, "cumulative-layout-shift");
  const tbtMs = numericAuditValue(report, "total-blocking-time");
  const documentTransferBytes = resourceTransferBytes(report, "network-requests", "document");
  const scriptTransferBytes = resourceTransferBytes(report, "resource-summary", "script");
  const failures = [];
  const context = `${formFactor} ${pageLabel}`;

  if (lcpMs === null)
    failures.push(`Lighthouse report is missing a numeric LCP value for ${context}.`);
  else if (lcpMs > PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.lcpMs) {
    failures.push(
      `LCP ${lcpMs}ms exceeds ${PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.lcpMs}ms for ${context}.`
    );
  }

  if (cls === null)
    failures.push(`Lighthouse report is missing a numeric CLS value for ${context}.`);
  else if (cls > PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.cls) {
    failures.push(`CLS ${cls} exceeds ${PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.cls} for ${context}.`);
  }

  if (tbtMs === null)
    failures.push(`Lighthouse report is missing a numeric TBT value for ${context}.`);
  else if (tbtMs > PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.tbtMs) {
    failures.push(
      `TBT ${tbtMs}ms exceeds ${PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.tbtMs}ms for ${context}.`
    );
  }

  if (documentTransferBytes === null) {
    failures.push(`Lighthouse report is missing a numeric document transfer size for ${context}.`);
  } else if (documentTransferBytes > PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.documentTransferBytes) {
    failures.push(
      `Document transfer ${documentTransferBytes} bytes exceeds ${PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.documentTransferBytes} bytes for ${context}.`
    );
  }

  if (scriptTransferBytes === null) {
    failures.push(`Lighthouse report is missing a numeric script transfer size for ${context}.`);
  } else if (scriptTransferBytes > PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.scriptTransferBytes) {
    failures.push(
      `Script transfer ${scriptTransferBytes} bytes exceeds ${PUBLIC_PAGE_LIGHTHOUSE_THRESHOLDS.scriptTransferBytes} bytes for ${context}.`
    );
  }

  return {
    failures,
    formFactor,
    metrics: { cls, documentTransferBytes, lcpMs, scriptTransferBytes, tbtMs },
    passed: failures.length === 0,
    url: report?.finalUrl ?? report?.requestedUrl ?? "unknown"
  };
}

export const evaluatePublicHomeLighthouseReport = evaluatePublicPageLighthouseReport;

function formatBytes(value) {
  return value === null ? "unavailable" : `${(value / 1024).toFixed(1)} KiB`;
}

function reportObservations(report) {
  const resourceSummary = report?.audits?.["resource-summary"]?.details?.items ?? [];
  const scriptTransfer = resourceSummary.find(
    (item) => item.resourceType === "script"
  )?.transferSize;
  return {
    bootupMs: numericAuditValue(report, "bootup-time"),
    mainThreadMs: numericAuditValue(report, "mainthread-work-breakdown"),
    scriptTransferBytes: typeof scriptTransfer === "number" ? scriptTransfer : null,
    totalTransferBytes: numericAuditValue(report, "total-byte-weight"),
    unusedJavaScriptBytes: numericAuditValue(report, "unused-javascript")
  };
}

async function runCommand(command, args) {
  await new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: repositoryRoot,
      env: { ...process.env, NODE_ENV: "production" },
      stdio: "inherit"
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolvePromise();
      else
        reject(
          new Error(`Lighthouse exited with ${signal ? `signal ${signal}` : `code ${code}`}.`)
        );
    });
  });
}

export function publicHomeLighthouseArguments({ lighthouseCli, mode, reportBase, url }) {
  const args = [
    lighthouseCli,
    url,
    "--only-categories=performance",
    "--throttling-method=devtools",
    "--output=json",
    "--output=html",
    `--output-path=${reportBase}`,
    "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage",
    "--disable-full-page-screenshot",
    "--quiet"
  ];
  if (mode === "desktop") args.push("--preset=desktop");
  if (mode === "mobile") {
    args.push(`--config-path=${resolve(scriptDirectory, "public-mobile-lighthouse.mjs")}`);
  }
  return args;
}

async function auditMode({ lighthouseCli, mode, pageLabel, pageSlug, reportDirectory, url }) {
  const reportBase = resolve(reportDirectory, `${pageSlug}-${mode}`);
  const args = publicHomeLighthouseArguments({ lighthouseCli, mode, reportBase, url });

  await runCommand(process.execPath, args);
  const jsonPath = `${reportBase}.report.json`;
  const report = JSON.parse(await readFile(jsonPath, "utf8"));
  return {
    evaluation: evaluatePublicPageLighthouseReport(report, { pageLabel }),
    observations: reportObservations(report)
  };
}

export async function runPublicHomeLighthouse({
  reportDirectory = defaultReportDirectory,
  url = process.env.PUBLIC_HOME_URL ?? "http://localhost:3000/",
  pageLabel = "Home",
  pageSlug = "home"
} = {}) {
  await mkdir(reportDirectory, { recursive: true });
  const lighthouseCli = require.resolve("lighthouse/cli/index.js");
  const results = [];

  for (const mode of ["mobile", "desktop"]) {
    const result = await auditMode({
      lighthouseCli,
      mode,
      pageLabel,
      pageSlug,
      reportDirectory,
      url
    });
    results.push({ mode, ...result });
    const { metrics } = result.evaluation;
    const observations = result.observations;
    console.log(
      `${pageLabel} ${mode}: LCP ${metrics.lcpMs?.toFixed(0) ?? "missing"}ms, CLS ${metrics.cls ?? "missing"}, TBT ${metrics.tbtMs?.toFixed(0) ?? "missing"}ms, document transfer ${formatBytes(metrics.documentTransferBytes)}, script transfer ${formatBytes(metrics.scriptTransferBytes)}, total transfer ${formatBytes(observations.totalTransferBytes)}, main thread ${observations.mainThreadMs?.toFixed(0) ?? "unavailable"}ms.`
    );
  }

  const failures = results.flatMap((result) =>
    result.evaluation.failures.map((failure) => `${result.mode}: ${failure}`)
  );
  return { failures, passed: failures.length === 0, results };
}

export function runPublicAboutLighthouse({
  reportDirectory = defaultReportDirectory,
  url = process.env.PUBLIC_ABOUT_URL ?? "http://localhost:3000/about-us"
} = {}) {
  return runPublicHomeLighthouse({ reportDirectory, url, pageLabel: "About", pageSlug: "about" });
}

export function runPublicPricingLighthouse({
  reportDirectory = defaultReportDirectory,
  url = process.env.PUBLIC_PRICING_URL ?? "http://localhost:3000/pricing"
} = {}) {
  return runPublicHomeLighthouse({
    reportDirectory,
    url,
    pageLabel: "Pricing",
    pageSlug: "pricing"
  });
}

export function runPublicOnboardingLighthouse({
  reportDirectory = defaultReportDirectory,
  url = process.env.PUBLIC_ONBOARDING_URL ?? "http://localhost:3000/onboarding"
} = {}) {
  return runPublicHomeLighthouse({
    reportDirectory,
    url,
    pageLabel: "Onboarding",
    pageSlug: "onboarding"
  });
}

export function runPublicFeatureDetailLighthouse({
  reportDirectory = defaultReportDirectory,
  url = process.env.PUBLIC_FEATURE_DETAIL_URL ??
    `http://localhost:3000${PUBLIC_FEATURE_DETAIL_LIGHTHOUSE_PATH}`
} = {}) {
  return runPublicHomeLighthouse({
    reportDirectory,
    url,
    pageLabel: "Feature Detail",
    pageSlug: "feature-detail"
  });
}

export function runPublicBlogPostLighthouse({
  reportDirectory = defaultReportDirectory,
  url = process.env.PUBLIC_BLOG_POST_URL ??
    `http://localhost:3000${PUBLIC_BLOG_POST_LIGHTHOUSE_PATH}`
} = {}) {
  return runPublicHomeLighthouse({
    reportDirectory,
    url,
    pageLabel: "Blog Post",
    pageSlug: "blog-post"
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const results = [
      await runPublicHomeLighthouse(),
      await runPublicAboutLighthouse(),
      await runPublicPricingLighthouse(),
      await runPublicOnboardingLighthouse(),
      await runPublicFeatureDetailLighthouse(),
      await runPublicBlogPostLighthouse()
    ];
    const failures = results.flatMap((result) => result.failures);
    if (failures.length > 0) {
      console.error(failures.join("\n"));
      process.exitCode = 1;
    } else {
      console.log(
        "Public Home, About, Pricing, Onboarding, Feature Detail, and Blog Post Lighthouse performance budgets passed in mobile and desktop modes."
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
