import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import { parseCmsContentSyncArguments, runCmsContentSyncCli } from "./cli.js";

const hash = "a".repeat(64);

describe("CMS content sync CLI", () => {
  it("parses strict command arguments and rejects unknown or missing options", () => {
    expect(
      parseCmsContentSyncArguments(["export", "--output", resolve("content.tar.gz")])
    ).toMatchObject({ command: "export" });
    expect(() => parseCmsContentSyncArguments([])).toThrow(/command/u);
    expect(() => parseCmsContentSyncArguments(["unknown"])).toThrow(/unknown command/iu);
    expect(() =>
      parseCmsContentSyncArguments(["export", "--output", resolve("content.tar.gz"), "--bad"])
    ).toThrow(/unknown option/iu);
    expect(() =>
      parseCmsContentSyncArguments(["dry-run", "--package", resolve("a.tar.gz")])
    ).toThrow(/plan-output/u);
  });

  it("requires both exact apply hash confirmations", () => {
    const base = ["apply", "--package", resolve("content.tar.gz"), "--plan", resolve("plan.json")];
    expect(() => parseCmsContentSyncArguments(base)).toThrow(/confirm-package-sha/u);
    expect(() => parseCmsContentSyncArguments([...base, "--confirm-package-sha", hash])).toThrow(
      /confirm-plan-sha/u
    );
    expect(
      parseCmsContentSyncArguments([
        ...base,
        "--confirm-package-sha",
        hash,
        "--confirm-plan-sha",
        hash
      ])
    ).toMatchObject({ command: "apply", confirmPackageSha256: hash, confirmPlanSha256: hash });
  });

  it("emits one sanitized machine-readable summary and nonzero status on failure", async () => {
    const stdout = vi.fn();
    const stderr = vi.fn();
    const runtime = {
      execute: vi.fn(async () => {
        throw new Error("postgres://admin:secret@private/db مرحبا confidential content");
      })
    };
    const status = await runCmsContentSyncCli(["fingerprint"], runtime, { stdout, stderr });
    expect(status).toBe(1);
    expect(stdout).not.toHaveBeenCalled();
    expect(stderr).toHaveBeenCalledTimes(1);
    const output = stderr.mock.calls[0]![0] as string;
    expect(output).toContain("CMS_CONTENT_SYNC_FAILED");
    expect(output).not.toContain("secret");
    expect(output).not.toContain("مرحبا");
    expect(output.trim().split("\n")).toHaveLength(1);
  });

  it("prints only the runtime summary on success", async () => {
    const stdout = vi.fn();
    const stderr = vi.fn();
    const status = await runCmsContentSyncCli(
      ["fingerprint"],
      { execute: vi.fn(async () => ({ status: "ok", overallSha256: hash, count: 7 })) },
      { stdout, stderr }
    );
    expect(status).toBe(0);
    expect(stdout).toHaveBeenCalledWith(
      JSON.stringify({ status: "ok", overallSha256: hash, count: 7 })
    );
    expect(stderr).not.toHaveBeenCalled();
  });
});
