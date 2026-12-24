import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  evaluateRepositoryPublication,
  findPublicationViolations,
  findUnsafeExampleAssignments
} from "./repository-publication-policy.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const fixture = (t) => {
  const base = join(root, "tmp", "publication-policy");
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, "fixture-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  execFileSync("git", ["init", "--quiet"], { cwd: repo });
  execFileSync("git", ["config", "core.autocrlf", "false"], { cwd: repo });
  return repo;
};

test("rejects private documentation and nested instructions in every source root", () => {
  const paths = [
    "WORKSPACE.md",
    "workspace/notes.md",
    "workspace/schema.json",
    "apps/backend-api/WORKSPACE.md",
    "packages/media/RULES.md",
    "packages/media/instructions.markdown",
    "docs/prd/product.docx",
    "docs/plans/MASTER_PLAN.md",
    "docs/drafts/specs/release.md",
    "docs/proposals/offer.pdf",
    "docs/technical/nested/WORKSPACE.md",
    "docs/technical/RULES.md",
    "docs/technical/WORKSPACE.md/index.md",
    "docs/technical/.workspace/progress.md",
    ".workspace/release/progress.md",
    ".editor/session.json",
    ".tooling/hosting.json",
    "apps/backend-api/src/.editor/notes.json",
    "packages/database/.local/notes.md",
    "tools-private/promote.mjs",
    "apps/unknown/README.md",
    "packages/unknown/README.md",
    "infrastructure/README.md",
    "infrastructure/self-hosted/README.md",
    "infrastructure/self-hosted/cd/operations.md",
    "CHANGELOG.md"
  ];
  assert.deepEqual(findPublicationViolations(paths), [...paths].sort());
});

test("keeps hosted automation outside the company source snapshot", () => {
  const paths = [
    ".github/workflows/check.yaml",
    ".github/actions/build/action.yml",
    ".GITHUB/WORKFLOWS/check.yml",
    "apps/.github/workflows/check.yaml"
  ];
  assert.deepEqual(findPublicationViolations(paths), [...paths].sort());
});

test("allows only approved technical Markdown and known app/package READMEs", () => {
  const paths = [
    "README.md",
    "docs/technical/README.md",
    "docs/technical/architecture.md",
    "docs/technical/operations/backup.md",
    "apps/public-website/README.md",
    "apps/admin-dashboard/README.md",
    "apps/backend-api/README.md",
    "apps/background-worker/README.md",
    "packages/cms-page-builder-engine/README.md",
    "packages/database/README.md",
    "packages/media/README.md",
    "packages/shared-ui/README.md",
    "packages/shared-types-validation/README.md",
    "packages/integrations/README.md",
    "packages/integrations/odoo/README.md",
    "infrastructure/self-hosted/cd/README.md",
    "apps/backend-api/src/main.ts",
    "apps/backend-api/src/auth/request-headers.ts",
    "apps/backend-api/src/project-notes/service.ts",
    "docs/technical/new-feature.md",
    "docs/technical/new-feature/configuration.md",
    "packages/database/prisma/migrations/20270101010101_new_feature/migration.sql",
    "apps/public-website/src/app/.well-known/security.txt/route.ts",
    "apps/public-website/src/app/.well-known/security.txt/route.test.ts",
    "infrastructure/self-hosted/cd/.gitignore",
    "apps/admin-dashboard/src/app/(protected)/odoo/logs/page.tsx",
    "apps/admin-dashboard/src/app/(protected)/system/logs/page.tsx",
    ".env.example",
    "infrastructure/digitalocean/env.staging.example",
    "packages/database/prisma/seed/assets/public-design/manifest.json"
  ];
  assert.deepEqual(findPublicationViolations(paths), []);
});

test("rejects secrets and generated paths without treating source logs as runtime output", () => {
  const paths = [
    ".env",
    ".env.staging",
    ".ENV.EXAMPLE",
    "apps/backend-api/.env.example",
    "logs/api.log",
    "apps/backend-api/logs/app.log",
    "packages/x/src/logs/report.json",
    "apps/backend-api/src/logs/app.log",
    "tmp/prd.txt",
    "uploads/media.png",
    "local-uploads/media.png",
    "coverage/index.html",
    "test-results/results.json",
    "playwright-report/index.html",
    "blob-report/report.zip",
    "output/report.json",
    "apps/admin-dashboard/.next/build.json",
    "apps/backend-api/dist/main.js",
    "apps/backend-api/private-key.pem",
    "apps/public-website/build/page.js",
    "apps/public-website/next-env.d.ts",
    "apps/backend-api/tsconfig.tsbuildinfo",
    "apps/backend-api/src/../.env",
    "/README.md"
  ];
  assert.deepEqual(findPublicationViolations(paths), [...paths].sort());
});

test("applies private boundaries case-insensitively and refuses alternate documentation casing", () => {
  const paths = [
    "Docs/PRIVATE.txt",
    "WORKSPACE/OWNER.txt",
    "Apps/Backend-Api/Dist/main.js",
    "apps/backend-api/PRIVATE-KEY.PEM",
    "docs/technical/private.Markdown",
    "Readme.md"
  ];
  assert.deepEqual(findPublicationViolations(paths), [...paths].sort());
});

test("rejects real-looking secrets in the committed environment example without exposing values", () => {
  assert.deepEqual(
    findUnsafeExampleAssignments(
      [
        "JWT_SECRET=5x!pR7vN2qL9cD4mK8sT6wY3bH1jF0zA",
        "S3_SECRET_ACCESS_KEY=real-looking-value",
        "PASSWORD_RESET_TOKEN_TTL_MINUTES=30"
      ].join("\n")
    ),
    ["JWT_SECRET", "S3_SECRET_ACCESS_KEY"]
  );
});

test("allows explicit placeholders and local-only environment values", () => {
  assert.deepEqual(
    findUnsafeExampleAssignments(
      [
        "DATABASE_URL=postgresql://taskedin_dev:taskedin_dev_password@localhost:5432/taskedin_cms_dev?schema=public",
        "REDIS_URL=redis://localhost:6379",
        "JWT_SECRET=development-placeholder-change-before-use",
        "PASSWORD_RESET_TOKEN_SECRET=replace-with-a-dedicated-32-character-minimum-secret",
        "PASSWORD_RESET_TOKEN_TTL_MINUTES=30",
        "AUTH_PASSWORD_RESET_SOURCE_LIMIT=5",
        "AUTH_PASSWORD_RESET_SOURCE_WINDOW_SECONDS=300",
        "AUTH_PASSWORD_RESET_ACCOUNT_LIMIT=3",
        "AUTH_PASSWORD_RESET_ACCOUNT_WINDOW_SECONDS=900",
        "AUTH_PASSWORD_RESET_RESPONSE_FLOOR_MS=300",
        "AUTH_PASSWORD_RESET_RESPONSE_JITTER_MS=100",
        "S3_ACCESS_KEY_ID=dev-placeholder-access-key",
        "S3_SECRET_ACCESS_KEY=dev-placeholder-secret-key",
        "ODOO_PASSWORD=TBD",
        "SEED_SUPER_ADMIN_PASSWORD="
      ].join("\n")
    ),
    []
  );
});

function evaluateDocument(path, contents) {
  return evaluateRepositoryPublication({ paths: [path], documents: { [path]: contents } });
}

test("rejects private instruction and execution-plan content copied into approved documentation", () => {
  for (const contents of [
    "# Workspace instructions\nUse these private preferences.",
    "# User Working Preferences",
    "<INSTRUCTIONS>private</INSTRUCTIONS>",
    "Use workspace:executing-plans.",
    "# Implementation Plan\n- [ ] Task 1: change code",
    "Context from .workspace/drafts/release/spec.md",
    "Consult docs/prd/product.docx",
    "Local automation instructions",
    "Instructions for the coding tool",
    "Follow WORKSPACE.md",
    "Confidential — for proposal evaluation purposes only"
  ]) {
    const failures = evaluateDocument("docs/technical/architecture.md", contents);
    assert.match(failures.join("\n"), /private|instruction|plan/i, contents);
  }
});

test("rejects actual key material and unsafe local documentation links without leaking content", () => {
  for (const contents of [
    "-----BEGIN OPENSSH PRIVATE KEY-----\nfixture-key-material\n-----END OPENSSH PRIVATE KEY-----",
    "-----BEGIN RSA PRIVATE KEY-----\ntruncated-fixture-key-material",
    "JWT_SECRET=fixture-live-secret-value",
    "[notes](C:/Users/staff/secret.txt)",
    "[notes](file:///C:/private/notes.md)",
    "[plan](../plans/private.md)",
    "[key](../../.env)",
    "[plan](../%70lans/private.md)",
    "[notes]: C:/Users/staff/secret.txt",
    '<a href="file:///C:/private/file">notes</a>'
  ]) {
    const failures = evaluateDocument("docs/technical/security.md", contents);
    assert.ok(failures.length > 0, contents);
    assert.equal(failures.join("\n").includes("fixture-key-material"), false);
  }
});

test("accepts professional architecture, security, HTTP and operations descriptions", () => {
  assert.deepEqual(
    evaluateRepositoryPublication({
      paths: ["README.md", "docs/technical/security.md"],
      documents: {
        "README.md":
          "# Taskedin CMS\nRead [security](docs/technical/security.md) and [API source](apps/backend-api/src/main.ts).",
        "docs/technical/security.md": [
          "# Security and operations",
          "The browser Accept-Language header is used for locale selection.",
          "Workers run background jobs. Public requests are validated by the API.",
          "Set JWT_SECRET through the deployment secret store. Never paste private keys.",
          "The implementation uses optimistic versions and local development uses http://localhost:3000.",
          "Read [architecture](architecture.md#api), [source](../../apps/backend-api/src/main.ts),",
          "[upstream](https://nodejs.org/api/crypto.html), and [section](#security)."
        ].join("\n")
      }
    }),
    []
  );
});

test("Git ignores retain private files while exposing approved documentation and source logs", (t) => {
  const repo = fixture(t);
  writeFileSync(join(repo, ".gitignore"), readFileSync(join(root, ".gitignore")));
  const ignored = [
    "WORKSPACE.md",
    "docs/plans/private.md",
    "workspace/owner.md",
    ".workspace/drafts/progress.md",
    "apps/unknown/README.md",
    "infrastructure/self-hosted/README.md",
    "logs/runtime.log"
  ];
  const paths = [
    ...ignored,
    "README.md",
    "docs/technical/architecture.md",
    "docs/technical/nested/README.md",
    "apps/admin-dashboard/README.md",
    "packages/integrations/odoo/README.md",
    "infrastructure/self-hosted/cd/README.md",
    "apps/admin-dashboard/src/app/(protected)/odoo/logs/page.tsx"
  ];
  const result = spawnSync("git", ["check-ignore", "--stdin"], {
    cwd: repo,
    input: paths.join("\n"),
    encoding: "utf8"
  });
  assert.equal(result.status, 0);
  assert.deepEqual(result.stdout.trim().split(/\r?\n/), ignored);
});

test("the approved deployment README remains subject to documentation content checks", () => {
  const path = "infrastructure/self-hosted/cd/README.md";
  const failures = evaluateDocument(
    path,
    "# Deployment protocol\n[private](file:///C:/private.txt)"
  );
  assert.match(failures.join("\n"), /unsafe.*link/i);
});

test("CLI inspects tracked documentation and fails when it contains a private link", (t) => {
  const repo = fixture(t);
  writeFileSync(join(repo, "README.md"), "# Product\n[private](file:///C:/private.txt)\n");
  execFileSync("git", ["add", "README.md"], { cwd: repo });
  const result = spawnSync(
    process.execPath,
    [join(root, "infrastructure/scripts/repository-publication-policy.mjs"), "--root", repo],
    { encoding: "utf8" }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unsafe.*link/i);
});
