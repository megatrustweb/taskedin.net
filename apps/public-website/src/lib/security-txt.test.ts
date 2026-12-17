import { describe, expect, it } from "vitest";
import { buildSecurityTxt } from "./security-txt";

const now = new Date("2026-10-07T08:00:00.000Z");

describe("security.txt", () => {
  it("stays absent without an approved contact", () => {
    expect(buildSecurityTxt({}, now)).toBeNull();
    expect(buildSecurityTxt({ SECURITY_CONTACT: "" }, now)).toBeNull();
  });

  it.each([
    "security@example.test",
    "javascript:alert(1)",
    "mailto:security@example.test%0aPreferred-Languages:%20en",
    "https://user:pass@example.test/security"
  ])("rejects unsafe contact %s", (SECURITY_CONTACT) => {
    expect(buildSecurityTxt({ SECURITY_CONTACT }, now)).toBeNull();
  });

  it("builds a bounded canonical policy for an approved contact URI", () => {
    expect(
      buildSecurityTxt(
        {
          PUBLIC_SITE_URL: "https://www.example.test/",
          SECURITY_CONTACT: "mailto:security@example.test"
        },
        now
      )
    ).toBe(
      [
        "Contact: mailto:security@example.test",
        "Expires: 2027-04-05T08:00:00.000Z",
        "Canonical: https://www.example.test/.well-known/security.txt",
        "Preferred-Languages: ar, en",
        ""
      ].join("\n")
    );
  });
});
