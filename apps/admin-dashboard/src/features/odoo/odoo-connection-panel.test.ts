import { describe, it, expect } from "vitest";
import type { ConnectionView } from "@taskedin/shared-types-validation";
import { connectionInput } from "./odoo-connection-inputs";
const origin = "https://crm.example.invalid";
const value: ConnectionView = {
  version: 1,
  keyReady: true,
  liveAllowed: false,
  active: false,
  configured: true,
  locked: false,
  rotating: false,
  hasTokens: true,
  hasLogin: true,
  origins: [origin],
  origin,
  database: "db",
  login: "name",
  checkedAt: null,
  checkCode: null,
  fields: []
};
function input(fields: Record<string, string>, view = value) {
  const data = new FormData();
  for (const [name, content] of Object.entries({ origin, database: "db", ...fields }))
    data.set(name, content);
  return connectionInput(data, view);
}
describe("write-only provider form", () => {
  it("preserves blank credentials for the same account and removes unselected groups", () => {
    expect(input({ tokens: "on" })).toEqual({
      connection: { origin, database: "db" },
      removeLogin: true,
      removeTokens: false
    });
    expect(input({ account: "on", login: "name", appKey: "changed" })).toEqual({
      connection: { origin, database: "db", login: "name", appKey: "changed" },
      removeLogin: false,
      removeTokens: true
    });
  });
  it("requires both tokens to recover from an uncertain exchange", () => {
    expect(input({ tokens: "on" }, { ...value, rotating: true })).toBeUndefined();
    expect(input({ tokens: "on", accessToken: "new" })).toBeUndefined();
    expect(
      input(
        { tokens: "on", accessToken: "new", refreshToken: "next" },
        { ...value, rotating: true }
      )
    ).toBeDefined();
  });
  it("rejects reuse for a new destination, account or database", () => {
    expect(input({ tokens: "on", origin: "https://other.example.invalid" })).toBeUndefined();
    expect(input({ tokens: "on", database: "other" })).toBeUndefined();
    expect(input({ account: "on", login: "other" })).toBeUndefined();
    expect(input({})).toBeUndefined();
  });

  it("requires host approval capability, explicit consent and new credentials together", () => {
    const view = { ...value, customOriginAllowed: true };
    const change = { origin: "https://new.example.invalid", tokens: "on", approveOrigin: "on" };
    const credentials = { accessToken: "fixture-new", refreshToken: "fixture-next" };
    expect(input({ ...change, ...credentials })).toBeUndefined();
    expect(input(change, view)).toBeUndefined();
    expect(input({ origin: change.origin, tokens: "on", ...credentials }, view)).toBeUndefined();
    expect(input({ ...change, ...credentials }, view)).toEqual({
      connection: { origin: change.origin, database: "db", ...credentials },
      removeLogin: true,
      removeTokens: false
    });
  });

  it.each([
    "http://example.invalid",
    "https://127.0.0.1",
    "https://a.internal",
    "https://a.local",
    "https://a.invalid/",
    "https://a.invalid/app",
    "https://user@a.invalid",
    "https://a.invalid:444",
    "https://first.invalid,https://second.invalid"
  ])("does not admit an unsafe custom destination %s", (origin) => {
    expect(
      input(
        { origin, approveOrigin: "on", tokens: "on", accessToken: "new", refreshToken: "next" },
        { ...value, customOriginAllowed: true }
      )
    ).toBeUndefined();
  });
});
