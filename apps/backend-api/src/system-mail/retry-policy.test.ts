import { describe, expect, it } from "vitest";
import type { SystemEmailLog } from "@taskedin/database/client";
import { rejectedByServer, retryableMessage } from "./retry-policy.js";

const row: SystemEmailLog = {
  id: "initial",
  event: "CONTACT",
  status: "FAILED",
  language: "ar",
  recipient: "t***@***",
  reason: "SMTP_REJECTED",
  attempt: 1,
  recipientStaffId: "recipient",
  retryOf: null,
  retriedAt: null,
  createdAt: new Date()
};

describe("email retry eligibility", () => {
  it.each(["INVITE", "RESET", "PASSWORD_CHANGED", "TEST", "UNRECOGNIZED"])(
    "never replays %s",
    (event) => expect(retryableMessage({ ...row, event })).toBe(false)
  );
  it.each([
    { status: "SENT" },
    { status: "PENDING" },
    { recipientStaffId: null },
    { attempt: 3 },
    { retriedAt: new Date() },
    { reason: "SMTP_ERROR" }
  ])("denies %o", (override) => {
    expect(retryableMessage({ ...row, ...override })).toBe(false);
  });
  it("requires an explicit SMTP rejection and an eligible notification", () => {
    expect(retryableMessage(row)).toBe(true);
    expect(retryableMessage({ ...row, event: "SECURITY", attempt: 2 })).toBe(true);
    for (const code of [400, 451, 550, 599]) {
      expect(rejectedByServer({ responseCode: code })).toBe(true);
    }
    for (const error of [
      undefined,
      null,
      new Error(),
      { responseCode: "550" },
      { responseCode: 250 },
      { responseCode: 600 }
    ]) {
      expect(rejectedByServer(error)).toBe(false);
    }
  });
});
