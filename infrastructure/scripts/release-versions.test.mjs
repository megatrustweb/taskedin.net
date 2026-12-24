import assert from "node:assert/strict";
import test from "node:test";
import { checkVersions, affectedApplications, releaseBaseline } from "./release-versions.mjs";

const previous = { public: "1.0.0", admin: "1.0.9", api: "1.0.0", worker: "1.0.0" };

test("staging comparisons use the local tracking ref and never silently switch baselines", () => {
  const staged = "a".repeat(40);
  const prior = "b".repeat(40);
  const git = (...args) => {
    assert.deepEqual(args, ["rev-parse", "--verify", "refs/remotes/origin/staging^{commit}"]);
    return staged + "\n";
  };
  assert.equal(releaseBaseline("--staging", prior, git), staged);
  assert.throws(() => releaseBaseline("--staging", prior, () => ""), /full base commit SHA/);
  assert.throws(
    () =>
      releaseBaseline("--staging", prior, () => {
        throw new Error("No staging ref");
      }),
    /No staging ref/
  );
  assert.equal(releaseBaseline(staged, prior), staged);
  assert.equal(releaseBaseline(undefined, prior), prior);
  assert.equal(releaseBaseline(undefined, "0".repeat(40)), undefined);
  assert.throws(() => releaseBaseline("--all", prior), /full base commit SHA/);
});

test("each changed application must advance, including consumers of shared code", () => {
  const admin = ["apps/admin-dashboard/src/app/page.tsx"];
  assert.throws(() => checkVersions(previous, previous, admin), /Increment the admin/);
  checkVersions({ ...previous, admin: "1.0.10" }, previous, admin);
  assert.deepEqual(
    [...affectedApplications(["packages/cms-page-builder-engine/src/index.ts"])].sort(),
    ["api", "public"]
  );
  assert.deepEqual(
    [...affectedApplications(["packages/shared-types-validation/src/site.ts"])].sort(),
    ["admin", "api", "public"]
  );
  assert.throws(
    () => checkVersions(previous, previous, ["apps/background-worker/src/index.ts"]),
    /Increment the api/
  );
  assert.throws(() => checkVersions({ ...previous, api: "1.1.0" }, previous), /Worker/);
});

test("documentation and tests may ship alone, invalid versions and downgrades fail", () => {
  checkVersions(previous, previous, [
    "apps/backend-api/README.md",
    "apps/public-website/src/model.test.ts",
    "docs/technical/index.md"
  ]);
  assert.throws(() => checkVersions({ ...previous, public: "1.0" }), /major.minor.patch/);
  assert.throws(() => checkVersions({ ...previous, admin: "1.0.1" }, previous), /decreased/);
});
