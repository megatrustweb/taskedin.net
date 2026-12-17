import { describe, expect, it } from "vitest";
import { parseTrustedProxyHops } from "./trusted-proxy.js";

describe("parseTrustedProxyHops", () => {
  it.each([
    [undefined, false],
    ["0", false],
    ["1", 1]
  ] as const)("parses %s", (value, expected) => {
    expect(parseTrustedProxyHops(value)).toBe(expected);
  });

  it.each(["true", "false", "2", "1.5", "127.0.0.1", " 1 ", ""])(
    "rejects unsupported value %s",
    (value) => {
      expect(() => parseTrustedProxyHops(value)).toThrow(/TRUST_PROXY_HOPS/);
    }
  );
});
