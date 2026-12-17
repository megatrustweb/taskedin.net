import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  buildCycloneDxSbom,
  validateSecurityDependencyPolicy,
  writeCycloneDxSbom
} from "./security-supply-chain.mjs";

test("dependency policy requires the approved exact Next.js version in both apps and lockfile", () => {
  const valid = {
    adminManifest: {
      dependencies: { next: "16.4.5" },
      devDependencies: { postcss: "8.5.29" }
    },
    backendManifest: {
      dependencies: { multer: "2.5.0", nodemailer: "10.1.4", sharp: "0.35.5" }
    },
    builderManifest: { dependencies: { "sanitize-html": "2.18.1" } },
    lockfile: { importers: {}, packages: { "next@16.4.5": {} } },
    publicManifest: {
      dependencies: { next: "16.4.5" },
      devDependencies: { postcss: "8.5.29" }
    },
    rootManifest: {
      pnpm: {
        overrides: {
          "baseline-browser-mapping": "2.11.0",
          "js-yaml": "4.3.2",
          multer: "2.5.0",
          "nanoid@3": "3.3.20",
          "postcss@8": "8.5.29",
          "proxy-addr": "2.0.8",
          qs: "6.16.1",
          "source-map-js": "1.2.2",
          "body-parser@2": "2.4.0",
          "cross-spawn@7": "7.1.1",
          "semver@7": "7.8.6"
        }
      }
    }
  };

  assert.deepEqual(validateSecurityDependencyPolicy(valid), []);
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      adminManifest: { dependencies: { next: "^16.4.5" } }
    }).join("\n"),
    /Admin.*16\.4\.5/
  );
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      lockfile: { importers: {}, packages: { "next@16.2.9": {} } }
    }).join("\n"),
    /lockfile.*16\.4\.5/i
  );
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      rootManifest: { pnpm: { overrides: { ...valid.rootManifest.pnpm.overrides, qs: "6.15.3" } } }
    }).join("\n"),
    /qs.*6\.16\.1/i
  );
});

test("SBOM generation is deterministic, secret-free, and inventories locked packages", () => {
  const lockfile = {
    lockfileVersion: "9.0",
    packages: {
      "@scope/tool@2.0.0": { resolution: { integrity: "sha512-ZXhhbXBsZQ==" } },
      "library@1.2.3": { resolution: { integrity: "sha512-ZXhhbXBsZQ==" } }
    }
  };

  const first = buildCycloneDxSbom(lockfile);
  const second = buildCycloneDxSbom(lockfile);
  assert.deepEqual(first, second);
  assert.equal(first.bomFormat, "CycloneDX");
  assert.equal(first.specVersion, "1.6");
  assert.deepEqual(
    first.components.map(({ name, version }) => [name, version]),
    [
      ["@scope/tool", "2.0.0"],
      ["library", "1.2.3"]
    ]
  );
  assert.doesNotMatch(JSON.stringify(first), /token|password|secret/i);
});

test("CLI writes the validated local SBOM without network or publication", async () => {
  const directory = await mkdtemp(join(tmpdir(), "taskedin-sbom-"));
  try {
    const lockfilePath = join(directory, "pnpm-lock.yaml");
    const outputPath = join(directory, "taskedin.cdx.json");
    await writeFile(
      lockfilePath,
      'lockfileVersion: "9.0"\npackages:\n  library@1.2.3:\n    resolution: {}\n'
    );

    await writeCycloneDxSbom({ lockfilePath, outputPath });
    const output = JSON.parse(await readFile(outputPath, "utf8"));
    assert.equal(output.components[0].purl, "pkg:npm/library@1.2.3");
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
});
