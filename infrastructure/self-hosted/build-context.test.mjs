import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isAllowedReleasePath } from "./release-archive.mjs";

const root = new URL("../../", import.meta.url);
const dockerfile = readFileSync(new URL("infrastructure/self-hosted/Dockerfile", root), "utf8");
const dockerignore = readFileSync(new URL(".dockerignore", root), "utf8");

test("external Next configuration imports are included in both build and source contexts", () => {
  for (const app of ["public-website", "admin-dashboard"]) {
    const config = readFileSync(new URL(`apps/${app}/next.config.mjs`, root), "utf8");
    const imports = [...config.matchAll(/from "\.\.\/\.\.\/(infrastructure\/scripts\/[^"]+)"/gu)];
    assert.ok(imports.length > 0, "Next configuration must retain its shared source contracts");
    for (const [, path] of imports) {
      assert.equal(isAllowedReleasePath(path), true, `Source archive omits ${path}`);
      assert.ok(dockerignore.split(/\r?\n/u).includes(`!${path}`), `Docker context omits ${path}`);
      assert.ok(dockerfile.includes(path), `Docker build omits ${path}`);
    }
  }
});

test("private preview route sources ship without exposing other private files", () => {
  const route = "apps/public-website/src/app/admin-preview/private/";
  const rules = dockerignore.split(/\r?\n/u);
  const exclusion = rules.indexOf("**/private/**");
  assert.ok(exclusion >= 0);
  const entries = [
    "page.tsx",
    "private-preview.client.tsx",
    "render-private-page.tsx",
    "private-preview.test.ts"
  ];
  for (const name of entries) {
    const path = route + name;
    assert.equal(isAllowedReleasePath(path), true);
    assert.ok(rules.indexOf("!" + path) > exclusion);
    assert.ok(readFileSync(new URL(path, root), "utf8").length > 0);
  }
  for (const name of [".env", "notes.txt", "other.tsx", "nested/page.tsx"]) {
    assert.equal(isAllowedReleasePath(route + name), false);
  }
  assert.equal(isAllowedReleasePath(route + "../private/page.tsx"), false);
  assert.equal(isAllowedReleasePath("apps/other/private/page.tsx"), false);
  assert.deepEqual(
    rules.filter((rule) => rule.startsWith("!" + route)),
    entries.map((name) => "!" + route + name)
  );
});
