import { describe, expect, it } from "vitest";
import {
  createAuthSyncEvent,
  millisecondsUntilSessionExpiry,
  parseAuthSyncEvent
} from "./auth-session";

describe("Admin browser auth session helpers", () => {
  it("round-trips valid cross-tab auth events", () => {
    const login = createAuthSyncEvent("login");
    const signedOut = createAuthSyncEvent("session-cleared", "signed-out");
    expect(parseAuthSyncEvent(JSON.stringify(login))).toEqual(login);
    expect(parseAuthSyncEvent(JSON.stringify(signedOut))).toEqual(signedOut);
  });

  it("rejects malformed, unknown, and over-shared cross-tab auth events", () => {
    const validSignedOut = {
      version: 1,
      type: "session-cleared",
      reason: "signed-out",
      timestamp: Date.now(),
      nonce: "event-1"
    };
    expect(parseAuthSyncEvent("not-json")).toBeNull();
    expect(parseAuthSyncEvent({ ...validSignedOut, timestamp: "now" })).toBeNull();
    expect(parseAuthSyncEvent({ ...validSignedOut, type: "unknown" })).toBeNull();
    expect(parseAuthSyncEvent({ ...validSignedOut, reason: "token-leaked" })).toBeNull();
    expect(parseAuthSyncEvent({ ...validSignedOut, route: "/pages" })).toBeNull();
    expect(parseAuthSyncEvent({ ...validSignedOut, staff: { id: "secret" } })).toBeNull();
  });

  it("calculates active and expired session timing", () => {
    const now = Date.parse("2026-08-13T10:00:00.000Z");
    expect(millisecondsUntilSessionExpiry("2026-08-13T10:01:00.000Z", now)).toBe(60_000);
    expect(millisecondsUntilSessionExpiry("2026-08-13T09:59:00.000Z", now)).toBe(-60_000);
    expect(millisecondsUntilSessionExpiry("invalid", now)).toBe(0);
  });
});
