import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const packageJson = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
const mainPlaywrightConfig = readFileSync(new URL("playwright.config.ts", root), "utf8");
const customPlaywrightConfig = readFileSync(
  new URL("playwright.custom-code.config.ts", root),
  "utf8"
);

const customCodeSpecs = [
  "tests/e2e/custom-code-block.spec.ts",
  "tests/e2e/custom-code-block-accessibility.spec.ts"
];

test("broad public and Admin E2E commands exclude stateful custom-code specs", () => {
  for (const scriptName of ["test:e2e:public", "test:e2e:admin", "test:a11y:public"]) {
    const script = packageJson.scripts[scriptName];
    for (const spec of customCodeSpecs) assert.doesNotMatch(script, new RegExp(spec));
  }
  assert.doesNotMatch(mainPlaywrightConfig, /custom-code-block(?:-accessibility)?\.spec\.ts/);
});

test("the dedicated command runs only the custom-code configuration", () => {
  assert.equal(
    packageJson.scripts["test:e2e:custom-code"],
    "playwright test --config=playwright.custom-code.config.ts"
  );
  assert.match(packageJson.scripts.test, /\bpnpm test:infrastructure\b/);
  assert.match(
    packageJson.scripts["test:infrastructure"],
    /infrastructure\/scripts\/\*\.test\.mjs/
  );
});

test("the dedicated configuration is serial across exactly Chromium, Firefox, and WebKit", () => {
  assert.match(customPlaywrightConfig, /testMatch:\s*customCodeSpecPatterns/);
  assert.match(customPlaywrightConfig, /fullyParallel:\s*false/);
  assert.match(customPlaywrightConfig, /workers:\s*1/);
  assert.deepEqual(
    [...customPlaywrightConfig.matchAll(/name:\s*"(chromium|firefox|webkit)"/g)].map(
      (match) => match[1]
    ),
    ["chromium", "firefox", "webkit"]
  );
  for (const spec of customCodeSpecs) {
    assert.match(customPlaywrightConfig, new RegExp(spec.split("/").at(-1).replace(".", "\\.")));
  }
});

test("the dedicated configuration runs the public preview without development HMR", () => {
  assert.match(customPlaywrightConfig, /@taskedin\/public-website build/);
  assert.match(customPlaywrightConfig, /@taskedin\/public-website exec next start/);
  assert.match(customPlaywrightConfig, /NODE_ENV:\s*"production"/);
});
