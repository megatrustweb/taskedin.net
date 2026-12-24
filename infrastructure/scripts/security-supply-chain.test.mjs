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
      dependencies: { next: "16.5.3" },
      devDependencies: { postcss: "8.5.29" }
    },
    backendManifest: {
      dependencies: { multer: "2.5.0", nodemailer: "10.6.7", sharp: "0.35.6" }
    },
    builderManifest: { dependencies: { "sanitize-html": "2.18.2" } },
    lockfile: {
      importers: {},
      packages: {
        "next@16.5.3": {},
        "sharp@0.35.6": {},
        "vite@8.4.4": {},
        "vitest@4.1.12": {},
        "@vitest/mocker@4.1.12": {},
        "lighthouse@13.9.0": {},
        "yaml@2.9.1": {}
      }
    },
    publicManifest: {
      dependencies: { next: "16.5.3" },
      devDependencies: { postcss: "8.5.29" }
    },
    rootManifest: {
      devDependencies: {
        lighthouse: "13.9.0",
        vite: "8.4.4",
        vitest: "4.1.12",
        yaml: "2.9.1"
      },
      pnpm: {
        overrides: {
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
        }
      }
    }
  };

  assert.deepEqual(validateSecurityDependencyPolicy(valid), []);
  for (const dependency of [
    "sharp@0.35.5",
    "@smithy/core@3.33.0",
    "nodemailer@10.0.15",
    "sanitize-html@2.18.0",
    "next@16.3.8",
    "zod@4.4.3",
    "cross-spawn@7.0.6",
    "semver@7.8.5",
    "lighthouse@12.8.2",
    "vite@8.0.16",
    "@vitest/mocker@4.1.9",
    "vitest@4.1.9",
    "yaml@2.8.1",
    "browserslist@4.28.2"
  ]) {
    const packages = { ...valid.lockfile.packages, [dependency]: {} };
    const errors = validateSecurityDependencyPolicy({ ...valid, lockfile: { packages } });
    assert.ok(errors.some((error) => error.includes(dependency)));
  }
  const unpinned = {
    ...valid.rootManifest,
    devDependencies: { ...valid.rootManifest.devDependencies, vite: "^8.4.4" }
  };
  assert.match(
    validateSecurityDependencyPolicy({ ...valid, rootManifest: unpinned }).join("\n"),
    /vite.*8\.4\.4/
  );
  for (const name of ["body-parser@2", "browserslist@4", "cross-spawn@7", "semver@7", "zod@4"]) {
    const overrides = { ...valid.rootManifest.pnpm.overrides };
    delete overrides[name];
    const errors = validateSecurityDependencyPolicy({
      ...valid,
      rootManifest: { pnpm: { overrides } }
    });
    assert.ok(errors.some((error) => error.includes(name)));
  }
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      adminManifest: { dependencies: { next: "^16.5.3" } }
    }).join("\n"),
    /Admin.*16\.5\.3/
  );
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      publicManifest: { ...valid.publicManifest, dependencies: { next: "16.3.8" } }
    }).join("\n"),
    /Public website.*16\.5\.3/
  );
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      lockfile: { importers: {}, packages: { "next@16.3.8": {} } }
    }).join("\n"),
    /lockfile.*16\.5\.3/i
  );
  assert.match(
    validateSecurityDependencyPolicy({
      ...valid,
      rootManifest: { pnpm: { overrides: { ...valid.rootManifest.pnpm.overrides, qs: "6.15.3" } } }
    }).join("\n"),
    /qs.*6\.17\.2/i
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
