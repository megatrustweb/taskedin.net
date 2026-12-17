import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("standard self-hosted command includes every self-hosted test file", () => {
  const packageJson = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8")
  );

  assert.equal(
    packageJson.scripts["self-hosted:test"],
    'node --test "infrastructure/self-hosted/*.test.mjs"'
  );
});
