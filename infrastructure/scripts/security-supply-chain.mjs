import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import manifest from "../../package.json" with { type: "json" };
import { parse as parseYaml } from "yaml";

const approvedNextVersion = "16.5.3";
const approvedSharpVersion = "0.35.6";
const approvedMailVersion = "10.6.7";
const approvedSanitizerVersion = "2.18.2";
const approvedTools = Object.freeze({
  lighthouse: "13.9.0",
  vite: "8.4.4",
  vitest: "4.1.12",
  yaml: "2.9.1"
});
const requiredSecurityOverrides = Object.freeze({
  "@smithy/core@3": "3.38.1",
  "baseline-browser-mapping": "2.11.0",
  "body-parser@2": "2.4.0",
  "browserslist@4": "4.28.7",
  "cross-spawn@7": "7.1.1",
  "js-yaml": "4.3.2",
  multer: "2.5.0",
  "nanoid@3": "3.3.20",
  "postcss@8": "8.5.29",
  "proxy-addr": "2.0.8",
  qs: "6.17.2",
  "semver@7": "7.8.6",
  "source-map-js": "1.2.2",
  "zod@4": "4.6.7"
});
const lockPins = new Map([
  ...Object.entries(requiredSecurityOverrides),
  ...Object.entries(approvedTools),
  ["@vitest/mocker", approvedTools.vitest],
  ["next", approvedNextVersion],
  ["nodemailer", approvedMailVersion],
  ["sanitize-html", approvedSanitizerVersion],
  ["sharp", approvedSharpVersion]
]);
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const defaultRepositoryRoot = resolve(scriptDirectory, "../..");

function packageIdentity(lockKey) {
  const normalized = lockKey.split("(", 1)[0];
  const separator = normalized.lastIndexOf("@");
  if (separator <= 0) return null;
  const name = normalized.slice(0, separator);
  const version = normalized.slice(separator + 1);
  if (!name || !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) return null;
  return { name, version };
}

function npmPurl(name, version) {
  if (name.startsWith("@")) {
    const [scope, packageName] = name.slice(1).split("/", 2);
    if (!scope || !packageName) return null;
    return `pkg:npm/%40${encodeURIComponent(scope)}/${encodeURIComponent(packageName)}@${encodeURIComponent(version)}`;
  }
  return `pkg:npm/${encodeURIComponent(name)}@${encodeURIComponent(version)}`;
}

export function validateSecurityDependencyPolicy({
  adminManifest,
  backendManifest,
  builderManifest,
  lockfile,
  publicManifest,
  rootManifest
}) {
  const errors = [];
  for (const [name, version] of Object.entries(approvedTools)) {
    if (rootManifest?.devDependencies?.[name] !== version) {
      errors.push(`Root devDependency ${name} must be pinned exactly to ${version}`);
    }
    if (!Object.hasOwn(lockfile?.packages ?? {}, `${name}@${version}`)) {
      errors.push(`Lockfile must contain ${name} ${version}`);
    }
  }
  if (publicManifest?.dependencies?.next !== approvedNextVersion) {
    errors.push(`Public website Next.js must be pinned exactly to ${approvedNextVersion}`);
  }
  if (adminManifest?.dependencies?.next !== approvedNextVersion) {
    errors.push(`Admin dashboard Next.js must be pinned exactly to ${approvedNextVersion}`);
  }
  if (!Object.hasOwn(lockfile?.packages ?? {}, `next@${approvedNextVersion}`)) {
    errors.push(`Lockfile must contain Next.js ${approvedNextVersion}`);
  }
  if (!Object.hasOwn(lockfile?.packages ?? {}, `sharp@${approvedSharpVersion}`)) {
    errors.push(`Lockfile must contain Sharp ${approvedSharpVersion}`);
  }
  for (const key of Object.keys(lockfile?.packages ?? {})) {
    const pkg = packageIdentity(key);
    if (!pkg) continue;
    const majorKey = `${pkg.name}@${pkg.version.split(".")[0]}`;
    const expected = lockPins.get(majorKey) ?? lockPins.get(pkg.name);
    if (expected && expected !== pkg.version) {
      errors.push(`Lockfile contains ${key}, expected ${expected}`);
    }
  }
  for (const [label, actual, expected] of [
    ["Backend Multer", backendManifest?.dependencies?.multer, requiredSecurityOverrides.multer],
    ["Backend Nodemailer", backendManifest?.dependencies?.nodemailer, approvedMailVersion],
    ["Backend Sharp", backendManifest?.dependencies?.sharp, approvedSharpVersion],
    [
      "Page builder sanitize-html",
      builderManifest?.dependencies?.["sanitize-html"],
      approvedSanitizerVersion
    ],
    ["Admin PostCSS", adminManifest?.devDependencies?.postcss, "8.5.29"],
    ["Public PostCSS", publicManifest?.devDependencies?.postcss, "8.5.29"]
  ]) {
    if (actual !== expected) errors.push(`${label} must be pinned exactly to ${expected}`);
  }
  const overrides = rootManifest?.pnpm?.overrides ?? {};
  for (const [packageName, expected] of Object.entries(requiredSecurityOverrides)) {
    if (overrides[packageName] !== expected) {
      errors.push(`Security override ${packageName} must be pinned exactly to ${expected}`);
    }
  }
  return errors;
}

export function buildCycloneDxSbom(lockfile) {
  const componentsByPurl = new Map();
  for (const lockKey of Object.keys(lockfile?.packages ?? {})) {
    const identity = packageIdentity(lockKey);
    if (!identity) continue;
    const purl = npmPurl(identity.name, identity.version);
    if (!purl) continue;
    componentsByPurl.set(purl, {
      "bom-ref": purl,
      name: identity.name,
      purl,
      type: "library",
      version: identity.version
    });
  }

  return {
    $schema: "https://cyclonedx.org/schema/bom-1.6.schema.json",
    bomFormat: "CycloneDX",
    components: [...componentsByPurl.values()].sort((left, right) =>
      left.purl < right.purl ? -1 : left.purl > right.purl ? 1 : 0
    ),
    metadata: {
      component: {
        name: "taskedin-cms",
        type: "application",
        version: manifest.version
      }
    },
    specVersion: "1.6",
    version: 1
  };
}

export async function writeCycloneDxSbom({ lockfilePath, outputPath }) {
  const lockfile = parseYaml(await readFile(lockfilePath, "utf8"));
  const sbom = buildCycloneDxSbom(lockfile);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(sbom, null, 2)}\n`, {
    encoding: "utf8",
    mode: 0o640
  });
  return sbom;
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function runPolicy(repositoryRoot) {
  const [adminManifest, backendManifest, builderManifest, lockfile, publicManifest, rootManifest] =
    await Promise.all([
      readJson(resolve(repositoryRoot, "apps/admin-dashboard/package.json")),
      readJson(resolve(repositoryRoot, "apps/backend-api/package.json")),
      readJson(resolve(repositoryRoot, "packages/cms-page-builder-engine/package.json")),
      readFile(resolve(repositoryRoot, "pnpm-lock.yaml"), "utf8").then(parseYaml),
      readJson(resolve(repositoryRoot, "apps/public-website/package.json")),
      readJson(resolve(repositoryRoot, "package.json"))
    ]);
  const errors = validateSecurityDependencyPolicy({
    adminManifest,
    backendManifest,
    builderManifest,
    lockfile,
    publicManifest,
    rootManifest
  });
  if (errors.length > 0) throw new Error(errors.join("; "));
}

async function runCli() {
  const [mode, repositoryRootArgument, outputPathArgument, ...unexpected] = process.argv.slice(2);
  if (unexpected.length > 0 || !["policy", "sbom"].includes(mode)) {
    throw new Error("Invalid arguments");
  }
  const repositoryRoot = resolve(repositoryRootArgument ?? defaultRepositoryRoot);
  if (mode === "policy") {
    if (outputPathArgument) throw new Error("Invalid arguments");
    await runPolicy(repositoryRoot);
    process.stdout.write("security dependency policy: OK\n");
    return;
  }
  await writeCycloneDxSbom({
    lockfilePath: resolve(repositoryRoot, "pnpm-lock.yaml"),
    outputPath: resolve(
      outputPathArgument ?? resolve(repositoryRoot, "tmp/security/taskedin-cms.cdx.json")
    )
  });
  process.stdout.write("local CycloneDX SBOM: OK\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runCli().catch((error) => {
    process.stderr.write(`security supply chain: FAILED (${error.message})\n`);
    process.exitCode = 1;
  });
}
