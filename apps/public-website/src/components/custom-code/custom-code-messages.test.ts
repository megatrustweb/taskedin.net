import { describe, expect, it } from "vitest";

import {
  createCustomCodeMessageBudget,
  parseCustomCodeFrameMessage,
  type CustomCodeMessageBudget
} from "./custom-code-messages";

const instanceToken = "22222222-2222-4222-8222-222222222222";
const frame = {} as Window;

function parse(
  data: unknown,
  overrides: Partial<{
    budget: CustomCodeMessageBudget;
    diagnosticsEnabled: boolean;
    now: number;
    origin: string;
    source: MessageEventSource | null;
    expectedSource: MessageEventSource | null;
    token: string;
  }> = {}
) {
  return parseCustomCodeFrameMessage(
    {
      data,
      origin: overrides.origin ?? "null",
      source: overrides.source === undefined ? frame : overrides.source
    },
    {
      budget: overrides.budget ?? createCustomCodeMessageBudget(0),
      diagnosticsEnabled: overrides.diagnosticsEnabled ?? false,
      instanceToken: overrides.token ?? instanceToken,
      now: overrides.now ?? 0,
      source: overrides.expectedSource === undefined ? frame : overrides.expectedSource
    }
  );
}

describe("custom-code frame message parser", () => {
  it("accepts only current opaque-origin ready and bounded height messages", () => {
    expect(parse({ version: 1, instanceToken, type: "ready" })).toEqual({
      budget: createCustomCodeMessageBudget(0),
      message: { type: "ready" }
    });
    expect(parse({ version: 1, instanceToken, type: "heartbeat" })).toEqual({
      budget: createCustomCodeMessageBudget(0),
      message: { type: "heartbeat" }
    });

    expect(parse({ version: 1, instanceToken, type: "height", height: 640 })).toEqual({
      budget: { diagnosticCount: 0, heightCount: 1, heightWindowStartedAt: 0 },
      message: { height: 640, type: "height" }
    });
  });

  it.each([
    ["same-origin", { origin: "https://taskedin.example" }],
    ["wrong source", { source: {} as Window }],
    ["null source", { source: null }],
    ["missing token", { data: { version: 1, type: "ready" } }],
    ["stale token", { token: "33333333-3333-4333-8333-333333333333" }],
    ["unknown version", { data: { version: 2, instanceToken, type: "ready" } }],
    ["unknown type", { data: { version: 1, instanceToken, type: "execute" } }]
  ])("rejects %s messages", (_label, options) => {
    const configured = options as {
      data?: unknown;
      origin?: string;
      source?: MessageEventSource | null;
      token?: string;
    };
    expect(
      parse(configured.data ?? { version: 1, instanceToken, type: "ready" }, configured)
    ).toBeNull();
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 100_001])(
    "rejects invalid height %s",
    (height) => {
      expect(parse({ version: 1, instanceToken, type: "height", height })).toBeNull();
    }
  );

  it("rejects inherited/prototype-shaped and extra-key payloads", () => {
    const inherited = Object.create({ version: 1, instanceToken, type: "ready" });

    expect(parse(inherited)).toBeNull();
    expect(parse({ version: 1, instanceToken, type: "ready", constructor: "spoof" })).toBeNull();
  });

  it("accepts at most ten height messages in one second and resets the next window", () => {
    let budget = createCustomCodeMessageBudget(0);
    for (let index = 0; index < 10; index += 1) {
      const parsed = parse(
        { version: 1, instanceToken, type: "height", height: 300 + index },
        { budget, now: index * 50 }
      );
      expect(parsed?.message.type).toBe("height");
      budget = parsed!.budget;
    }

    expect(
      parse({ version: 1, instanceToken, type: "height", height: 400 }, { budget, now: 900 })
    ).toBeNull();
    expect(
      parse({ version: 1, instanceToken, type: "height", height: 400 }, { budget, now: 1000 })
        ?.message
    ).toEqual({ height: 400, type: "height" });
  });

  it("allows bounded preview diagnostics only and caps them at 100 entries", () => {
    const diagnostic = {
      version: 1,
      instanceToken,
      type: "console",
      level: "warn",
      message: "Preview warning"
    };
    const accepted = parse(diagnostic, { diagnosticsEnabled: true });

    expect(accepted?.message).toEqual({
      level: "warn",
      message: "Preview warning",
      type: "console"
    });
    expect(parse(diagnostic)).toBeNull();
    expect(
      parse({ ...diagnostic, message: "x".repeat(4097) }, { diagnosticsEnabled: true })
    ).toBeNull();
    expect(
      parse(diagnostic, {
        budget: { diagnosticCount: 100, heightCount: 0, heightWindowStartedAt: 0 },
        diagnosticsEnabled: true
      })
    ).toBeNull();
  });

  it("reduces public runtime failures to a detail-free signal", () => {
    expect(parse({ version: 1, instanceToken, type: "runtime-error" })?.message).toEqual({
      type: "runtime-error"
    });
    expect(
      parse(
        { version: 1, instanceToken, type: "runtime-error", message: "private stack" },
        { diagnosticsEnabled: true }
      )?.message
    ).toEqual({ message: "private stack", type: "runtime-error" });
    expect(
      parse({ version: 1, instanceToken, type: "runtime-error", message: "private stack" })
    ).toBeNull();
  });
});
