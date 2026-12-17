import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { inspectPublicationHistory } from "./repository-publication-history.mjs";

const forbiddenDirectoryNames = new Set([
  ".codex",
  ".git",
  ".local-storage",
  ".minio",
  ".next",
  ".openai",
  ".superpowers",
  ".worktrees",
  "agents",
  "blob-report",
  "build",
  "coverage",
  "dist",
  "generated",
  "local-uploads",
  "uploads",
  "node_modules",
  "output",
  "playwright-report",
  "test-results",
  "tmp",
  "tools-private"
]);

const readmePaths = new Set([
  "README.md",
  "infrastructure/self-hosted/cd/README.md",
  ...["admin-dashboard", "backend-api", "background-worker", "public-website"].map(
    (name) => `apps/${name}/README.md`
  ),
  ...[
    "cms-page-builder-engine",
    "database",
    "integrations",
    "integrations/odoo",
    "media",
    "shared-types-validation",
    "shared-ui"
  ].map((name) => `packages/${name}/README.md`)
]);

export function isApprovedDocumentationPath(path) {
  return readmePaths.has(path) || /^docs\/technical\/(?:[^/]+\/)*[^/]+\.md$/u.test(path);
}

const secretLikeKeyPattern = /PASSWORD|SECRET|TOKEN|API_KEY|ACCESS_KEY|DATABASE_URL|REDIS_URL/i;
const nonSecretPasswordResetKeys = new Set([
  "AUTH_PASSWORD_RESET_ACCOUNT_LIMIT",
  "AUTH_PASSWORD_RESET_ACCOUNT_WINDOW_SECONDS",
  "AUTH_PASSWORD_RESET_RESPONSE_FLOOR_MS",
  "AUTH_PASSWORD_RESET_RESPONSE_JITTER_MS",
  "AUTH_PASSWORD_RESET_SOURCE_LIMIT",
  "AUTH_PASSWORD_RESET_SOURCE_WINDOW_SECONDS",
  "PASSWORD_RESET_TOKEN_TTL_MINUTES"
]);
const safeExampleValuePatterns = [
  /^$/,
  /^TBD$/i,
  /^development-placeholder(?:-.*)?$/i,
  /^dev-placeholder(?:-.*)?$/i,
  /^replace-with-a-dedicated-32-character-minimum-secret$/i,
  /^no-reply@example\.invalid$/i,
  /^postgresql:\/\/taskedin_dev:taskedin_dev_password@localhost:5432\/taskedin_cms_dev(?:\?schema=public)?$/i,
  /^redis:\/\/localhost:6379$/i
];

function isSecretLikePath(path) {
  const name = path.split("/").at(-1)?.toLowerCase() ?? "";
  return (
    /(?:^|[._-])(secret|secrets|credential|credentials)(?:[._-]|$)/u.test(name) ||
    /^(?:id_rsa|id_ed25519)(?:\.pub)?$/u.test(name) ||
    /^(?:private[._-])?key(?:[._-]|$)/u.test(name) ||
    /\.(?:key|pem|p12|pfx)$/u.test(name)
  );
}

export function isForbiddenPublicationPath(path) {
  if (typeof path !== "string" || !path || /[\\\x00-\x1f\x7f]/u.test(path)) return true;
  const lower = path.toLowerCase();
  if (/^\.github\/(?:actions|workflows)\//u.test(lower)) return true;
  const segments = lower.split("/");
  if (/^[a-z]:/u.test(lower) || segments.some((part) => ["", ".", ".."].includes(part)))
    return true;
  if (/\.(?:tsbuildinfo|log)$/u.test(lower) || isSecretLikePath(lower)) return true;
  if (segments.some((segment) => forbiddenDirectoryNames.has(segment))) return true;
  if (segments.some((segment) => /^(?:agents|skill|claude|gemini)\.md$/u.test(segment)))
    return true;
  if (segments.includes("logs") && !/^apps\/[^/]+\/src\/.+\/[^/]+$/u.test(lower)) return true;
  if (segments[0] === "docs" && !isApprovedDocumentationPath(path)) return true;
  if (/\.(?:md|markdown|mdx)$/u.test(lower) && !isApprovedDocumentationPath(path)) return true;
  if (segments.at(-1) === "next-env.d.ts") return true;
  if (segments.some((segment) => segment === ".env" || segment.startsWith(".env."))) {
    return path !== ".env.example";
  }

  return false;
}

export function findPublicationViolations(paths) {
  return paths.filter(isForbiddenPublicationPath).sort();
}

export function findUnsafeExampleAssignments(contents) {
  return contents
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const separator = line.indexOf("=");
      return {
        key: line.slice(0, separator).trim(),
        value: line.slice(separator + 1).trim()
      };
    })
    .filter(({ key }) => secretLikeKeyPattern.test(key))
    .filter(({ key }) => !nonSecretPasswordResetKeys.has(key.toUpperCase()))
    .filter(({ value }) => !safeExampleValuePatterns.some((pattern) => pattern.test(value)))
    .map(({ key }) => key)
    .sort();
}

function readTrackedPaths(repositoryRoot, fromStdin) {
  if (fromStdin) {
    return readFileSync(0, "utf8")
      .split(/[\0\r\n]+/)
      .filter(Boolean);
  }

  return execFileSync("git", ["ls-files", "-z"], {
    cwd: repositoryRoot,
    encoding: "utf8"
  })
    .split("\0")
    .filter(Boolean);
}

const privateDocumentationPatterns = [
  /\b(?:Codex|ChatGPT|Claude Code|Gemini CLI|OpenAI agent)\b/iu,
  /\b(?:AI[- ](?:coding[- ])?(?:agents?|assistants?)|autonomous (?:coding )?agents?)\b/iu,
  /(?:\.superpowers|superpowers:|\bAGENTS\.md\b|\bSKILL\.md\b|docs\/(?:prd|plans|superpowers|proposals)\/)/iu,
  /<\/?INSTRUCTIONS>/iu,
  /^#{1,6}\s+(?:.*agent instructions|user working preferences|implementation plan|execution plan)\b/imu,
  /^\s*-\s*\[[ x]\]\s*Task\s+\d+:/imu,
  /confidential\s*[—:-]\s*for proposal evaluation/iu
];

function documentationLinks(contents) {
  return [
    ...contents.matchAll(/\]\(\s*(?:<([^>]+)>|([^\s)]+))/gu),
    ...contents.matchAll(/^\s*\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/gmu),
    ...contents.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/giu)
  ].map((match) => match[1] ?? match[2]);
}

function isUnsafeDocumentationLink(path, value) {
  let target;
  try {
    target = decodeURIComponent(value);
  } catch {
    return true;
  }
  if (/^(?:https?:|mailto:)/iu.test(target) || target.startsWith("#")) return false;
  if (/^(?:[a-z][a-z0-9+.-]*:|\/|\\)/iu.test(target) || target.includes("\\")) return true;
  const file = target.split(/[?#]/u)[0];
  return isForbiddenPublicationPath(posix.normalize(posix.join(posix.dirname(path), file)));
}

export function findUnsafeDocumentationContent(path, contents) {
  const failures = [];
  if (privateDocumentationPatterns.some((pattern) => pattern.test(contents))) {
    failures.push("contains private instruction or execution-plan context");
  }
  if (/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----/u.test(contents)) {
    failures.push("contains private key material");
  }
  const assignments = contents
    .split(/\r?\n/u)
    .filter((line) => /^\s*(?:export\s+)?[A-Z][A-Z0-9_]*\s*=/u.test(line))
    .join("\n");
  if (findUnsafeExampleAssignments(assignments).length > 0) {
    failures.push("contains non-placeholder secret assignments");
  }
  if (documentationLinks(contents).some((target) => isUnsafeDocumentationLink(path, target))) {
    failures.push("contains an unsafe local documentation link");
  }
  return failures;
}

export function evaluateRepositoryPublication({ environmentExample = "", paths, documents = {} }) {
  const failures = findPublicationViolations(paths).map(
    (path) => `Forbidden publication path: ${path}`
  );
  const unsafeAssignments = findUnsafeExampleAssignments(environmentExample);
  if (unsafeAssignments.length > 0) {
    failures.push(
      `.env.example contains non-placeholder values for: ${unsafeAssignments.join(", ")}`
    );
  }
  for (const path of paths.filter(
    (path) => isApprovedDocumentationPath(path) && !isForbiddenPublicationPath(path)
  )) {
    if (Object.hasOwn(documents, path)) {
      failures.push(
        ...findUnsafeDocumentationContent(path, documents[path]).map(
          (reason) => `${path}: ${reason}`
        )
      );
    }
  }
  return failures;
}

function main() {
  const args = process.argv.slice(2);
  let repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  let fromStdin = false;
  let history = false;
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === "--stdin") fromStdin = true;
    else if (args[index] === "--history") history = true;
    else if (args[index] === "--root" && args[index + 1]) repositoryRoot = resolve(args[++index]);
    else
      throw new Error(
        "Usage: repository-publication-policy.mjs [--root <repository>] [--stdin] [--history]"
      );
  }
  const paths = readTrackedPaths(repositoryRoot, fromStdin);
  const environmentExample = paths.includes(".env.example")
    ? readFileSync(resolve(repositoryRoot, ".env.example"), "utf8")
    : "";
  const documents = Object.fromEntries(
    paths
      .filter((path) => isApprovedDocumentationPath(path) && !isForbiddenPublicationPath(path))
      .map((path) => [path, readFileSync(resolve(repositoryRoot, path), "utf8")])
  );
  const failures = evaluateRepositoryPublication({ environmentExample, paths, documents });
  if (history) {
    failures.push(
      ...inspectPublicationHistory(repositoryRoot, {
        isApprovedDocumentationPath,
        isForbiddenPublicationPath,
        findUnsafeDocumentationContent
      })
    );
  }

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
    return;
  }

  console.log("Repository publication policy passed.");
}

const entryPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPath === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Publication policy failed");
    process.exitCode = 1;
  }
}
