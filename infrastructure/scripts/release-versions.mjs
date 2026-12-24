import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const manifests = {
  public: "apps/public-website/package.json",
  admin: "apps/admin-dashboard/package.json",
  api: "apps/backend-api/package.json",
  worker: "apps/background-worker/package.json"
};
const applications = ["public", "admin", "api"];

// A shared package can change more than one deployed application.
const consumers = [
  ["apps/public-website/", ["public"]],
  ["apps/admin-dashboard/", ["admin"]],
  ["apps/backend-api/", ["api"]],
  ["apps/background-worker/", ["api"]],
  ["packages/database/", ["api"]],
  ["packages/media/", ["api"]],
  ["packages/integrations/", ["api"]],
  ["packages/cms-page-builder-engine/", ["api", "public"]],
  ["packages/", applications],
  ["infrastructure/scripts/next-security-headers.mjs", ["admin", "public"]],
  ["infrastructure/scripts/same-origin-proxy-config.mjs", ["admin", "public"]],
  ["infrastructure/scripts/build-public-style-assets.mjs", ["public"]]
];

export function affectedApplications(paths) {
  const affected = new Set();
  for (const path of paths) {
    if (/\.(?:md|test\.[^/]+|spec\.[^/]+)$/u.test(path)) continue;
    const match = consumers.find(([prefix]) => path.startsWith(prefix));
    for (const app of match?.[1] ?? []) affected.add(app);
  }
  return affected;
}

function versionParts(value) {
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u.test(value)
  ) {
    throw new Error("Expected a stable major.minor.patch version.");
  }
  return value.split(".").map(BigInt);
}

export function checkVersions(current, previous, paths = []) {
  const affected = affectedApplications(paths);
  if (current.worker !== current.api) throw new Error("Worker and API releases must match.");
  for (const app of applications) {
    const next = versionParts(current[app]);
    if (!previous) continue;
    const prior = versionParts(previous[app]);
    const difference = next.findIndex((part, index) => part !== prior[index]);
    if (difference < 0 && affected.has(app)) throw new Error("Increment the " + app + " version.");
    if (difference >= 0 && next[difference] < prior[difference]) {
      throw new Error("Version decreased for " + app + ".");
    }
  }
}

function git(...args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
    timeout: 15_000
  });
}

function versionsAt(revision) {
  return Object.fromEntries(
    Object.entries(manifests).map(([app, path]) => {
      const json = revision
        ? git("show", revision + ":" + path)
        : readFileSync(new URL("../../" + path, import.meta.url), "utf8");
      return [app, JSON.parse(json).version];
    })
  );
}

export function releaseBaseline(argument, fallback, runGit = git) {
  // An explicit staging comparison must fail if the local tracking ref is missing.
  const baseline =
    argument === "--staging"
      ? runGit("rev-parse", "--verify", "refs/remotes/origin/staging^{commit}").trim()
      : (argument ?? fallback);
  if (argument !== "--staging" && (!baseline || /^0{40}$/u.test(baseline))) return undefined;
  if (!/^[a-f0-9]{40}$/u.test(baseline)) throw new Error("Use a full base commit SHA.");
  return baseline;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baseline = releaseBaseline(process.argv[2], process.env.RELEASE_BASE_SHA);
  const current = versionsAt();
  const changed = baseline
    ? git("diff", "--no-renames", "--name-only", "-z", baseline, "--").split("\0")
    : [];
  checkVersions(current, baseline ? versionsAt(baseline) : undefined, changed);
  console.log(baseline ? "Compared with " + baseline : "Validated release versions", current);
}
