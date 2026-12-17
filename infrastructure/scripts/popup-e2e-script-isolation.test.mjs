import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const packageJson = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8")
);
const popupHelper = readFileSync(
  new URL("../../tests/e2e/helpers/popup-campaign.ts", import.meta.url),
  "utf8"
);
const popupLeadHelper = readFileSync(
  new URL("../../tests/e2e/helpers/popup-lead.ts", import.meta.url),
  "utf8"
);
const playwrightConfig = readFileSync(
  new URL("../../playwright.config.ts", import.meta.url),
  "utf8"
);
const popupPlaywrightConfig = readFileSync(
  new URL("../../playwright.popup.config.ts", import.meta.url),
  "utf8"
);

for (const [scriptName, popupSpec] of [
  ["test:e2e:public", "tests/e2e/public-popup.spec.ts"],
  ["test:e2e:admin", "tests/e2e/admin-popups.spec.ts"],
  ["test:a11y:public", "tests/e2e/public-popup-accessibility.spec.ts"]
]) {
  test(`${scriptName} isolates its popup fixture in a sequential Playwright invocation`, () => {
    const invocations = packageJson.scripts[scriptName].split("&&").map((value) => value.trim());
    const popupInvocations = invocations.filter((value) =>
      /--config=playwright\.popup\.config\.ts/.test(value)
    );
    const broadInvocations = invocations.filter(
      (value) => !/--config=playwright\.popup\.config\.ts/.test(value)
    );

    assert.equal(popupInvocations.length, 1);
    assert.ok(broadInvocations.length > 0);
    for (const invocation of broadInvocations) assert.doesNotMatch(invocation, /popup/i);
    assert.match(popupInvocations[0], new RegExp(popupSpec.replaceAll("/", "\\/")));
  });
}

test("test:e2e:admin runs the complete localization matrix after its isolated popup fixture", () => {
  const invocations = packageJson.scripts["test:e2e:admin"]
    .split("&&")
    .map((value) => value.trim());

  assert.match(invocations.at(-1), /tests\/e2e\/admin-localization\.spec\.ts$/);
});

test("both stateful popup Admin specs share the sequential popup configuration", () => {
  const invocations = packageJson.scripts["test:e2e:admin"]
    .split("&&")
    .map((value) => value.trim());
  const popupInvocations = invocations.filter((value) =>
    /--config=playwright\.popup\.config\.ts/.test(value)
  );
  assert.equal(popupInvocations.length, 1);
  assert.match(popupInvocations[0], /tests\/e2e\/admin-popups\.spec\.ts/);
  assert.match(popupInvocations[0], /tests\/e2e\/admin-popup-leads\.spec\.ts$/);
  for (const invocation of invocations.filter((value) => value !== popupInvocations[0])) {
    assert.doesNotMatch(invocation, /popup/i);
  }
});

test("popup fixtures delete only their own records and leave other campaigns running", () => {
  assert.match(popupHelper, /nameEn\.startsWith\(`E2E Popup \$\{label\}-`\)/);
  assert.match(popupHelper, /method:\s*"DELETE"/);
  assert.match(popupHelper, /getCampaign\(request, fixture\.campaign\.id\)/);
  assert.doesNotMatch(popupHelper, /nameEn\.startsWith\(["']E2E Popup["']\)/);

  const cleanup = popupHelper.slice(
    popupHelper.indexOf("cleanup: async () =>"),
    popupHelper.indexOf("return fixture;")
  );
  const deleteIndex = cleanup.indexOf("deletePopupRecord(request, fixture.campaign.id)");
  assert.ok(deleteIndex >= 0, "fixture cleanup must permanently delete its latest record");
  assert.doesNotMatch(
    popupHelper,
    /suspend(?:ed)?Campaigns|restoreSuspendedCampaigns|\/deactivate/i
  );
  const beforeDelete = popupHelper.slice(
    0,
    popupHelper.indexOf("async function deletePopupRecord")
  );
  assert.doesNotMatch(beforeDelete, /\/archive|method:\s*"DELETE"/);
  assert.match(
    popupHelper,
    /for \(const campaign of stale\) await deletePopupRecord\(request, campaign\.id\)/
  );
});

test("popup lead cleanup verifies campaign ownership and deletes only recorded IDs", () => {
  assert.match(popupLeadHelper, /createdLeadIds/);
  assert.match(popupLeadHelper, /record\.popupCampaignId !== campaignId/);
  assert.match(popupLeadHelper, /where:\s*\{\s*id\s*\}/);
  const cleanup = popupLeadHelper.slice(
    popupLeadHelper.indexOf("cleanup: async () =>"),
    popupLeadHelper.indexOf("function serializeLead")
  );
  assert.doesNotMatch(cleanup, /deleteMany\s*\(\s*\{?\s*\}?\s*\)/);
  assert.doesNotMatch(cleanup, /where:\s*\{\s*email/);
  assert.doesNotMatch(cleanup, /campaignName(?:Ar|En)/);
});

test("broad Playwright runs exclude popup fixtures and the dedicated config serializes them", () => {
  assert.match(playwrightConfig, /testIgnore:\s*popupSpecPatterns/);
  for (const popupSpec of [
    "public-popup.spec.ts",
    "admin-popups.spec.ts",
    "admin-popup-leads.spec.ts",
    "public-popup-accessibility.spec.ts"
  ]) {
    assert.match(playwrightConfig, new RegExp(popupSpec.replace(".", "\\.")));
  }
  assert.match(popupPlaywrightConfig, /testMatch:\s*popupSpecPatterns/);
  assert.match(popupPlaywrightConfig, /workers:\s*1/);
});

test("Playwright browsers use same-origin API and media paths", () => {
  assert.match(playwrightConfig, /NEXT_PUBLIC_API_BASE_URL:\s*"\/api\/v1"/);
  assert.match(playwrightConfig, /API_PROXY_TARGET:\s*`http:\/\/localhost:\$\{backendPort\}`/);
  assert.match(
    playwrightConfig,
    /MEDIA_PROXY_TARGET:\s*`http:\/\/localhost:\$\{backendPort\}\/uploads`/
  );
  assert.doesNotMatch(
    playwrightConfig,
    /NEXT_PUBLIC_API_BASE_URL:\s*`http:\/\/localhost:\$\{backendPort\}\/api\/v1`/
  );
});
