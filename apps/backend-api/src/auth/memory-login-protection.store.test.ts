import { describe, expect, it } from "vitest";
import type { LoginProtectionConfig } from "./login-protection.config.js";
import { MemoryLoginProtectionStore } from "./memory-login-protection.store.js";

const config: LoginProtectionConfig = {
  accountBlockDurationsMs: [60_000, 300_000, 900_000, 1_800_000],
  accountFailuresPerStage: 5,
  accountWindowMs: 900_000,
  appEnvironment: "test",
  hmacSecret: "1234567890abcdef",
  redisKeyPrefix: "test:auth-login:v1",
  sourceBlockMs: 60_000,
  sourceLimit: 10,
  sourceWindowMs: 60_000,
  sprayDistinctAccounts: 20,
  sprayWindowMs: 600_000
};

async function consume(
  store: MemoryLoginProtectionStore,
  index: number,
  nowMs: number,
  sourceKey = "source-a",
  accountKey = "account-a"
) {
  return store.consumeSource({
    accountKey,
    nowMs,
    requestId: `request-${index}`,
    sourceKey
  });
}

describe("MemoryLoginProtectionStore", () => {
  it("blocks the eleventh source request without extending the deadline", async () => {
    const store = new MemoryLoginProtectionStore(config);
    for (let index = 0; index < 10; index += 1) {
      await expect(consume(store, index, 1_000)).resolves.toMatchObject({ retryAfterMs: 0 });
    }

    await expect(consume(store, 10, 1_000)).resolves.toMatchObject({
      retryAfterMs: 60_000,
      sourceThresholdCrossed: true
    });
    await expect(consume(store, 11, 31_000)).resolves.toMatchObject({
      retryAfterMs: 30_000,
      sourceThresholdCrossed: false
    });
    await expect(consume(store, 12, 61_001)).resolves.toMatchObject({ retryAfterMs: 0 });
  });

  it("applies progressive account cooldowns after each five failures", async () => {
    const store = new MemoryLoginProtectionStore(config);
    let nowMs = 1_000;

    for (const expected of [60_000, 300_000, 900_000, 1_800_000, 1_800_000]) {
      for (let failure = 0; failure < 4; failure += 1) {
        await expect(
          store.recordAccountFailure({ accountKey: "account-a", nowMs: nowMs++ })
        ).resolves.toMatchObject({
          attemptsRemaining: 4 - failure,
          retryAfterMs: 0,
          thresholdCrossed: false
        });
      }
      const blocked = await store.recordAccountFailure({ accountKey: "account-a", nowMs });
      expect(blocked).toMatchObject({
        attemptsRemaining: 0,
        retryAfterMs: expected,
        thresholdCrossed: true
      });
      nowMs += expected + 1;
    }
  });

  it("does not extend account cooldown and resets escalation after fifteen quiet minutes", async () => {
    const store = new MemoryLoginProtectionStore(config);
    for (let failure = 0; failure < 5; failure += 1) {
      await store.recordAccountFailure({ accountKey: "account-a", nowMs: 1_000 + failure });
    }

    await expect(
      store.readAccountBlock({ accountKey: "account-a", nowMs: 31_004 })
    ).resolves.toEqual({ retryAfterMs: 30_000 });
    await expect(
      store.recordAccountFailure({ accountKey: "account-a", nowMs: 31_004 })
    ).resolves.toMatchObject({ retryAfterMs: 30_000, thresholdCrossed: false });

    const afterQuiet = 1_000 + 4 + 60_000 + 900_001;
    await expect(
      store.recordAccountFailure({ accountKey: "account-a", nowMs: afterQuiet })
    ).resolves.toMatchObject({ escalationStage: 0, retryAfterMs: 0 });
  });

  it("clears account failures without clearing the source budget", async () => {
    const store = new MemoryLoginProtectionStore(config);
    for (let failure = 0; failure < 4; failure += 1) {
      await store.recordAccountFailure({ accountKey: "account-a", nowMs: 1_000 + failure });
    }
    for (let request = 0; request < 10; request += 1) {
      await consume(store, request, 1_000);
    }

    await store.clearAccountFailures("account-a");

    await expect(
      store.recordAccountFailure({ accountKey: "account-a", nowMs: 2_000 })
    ).resolves.toMatchObject({ escalationStage: 0, retryAfterMs: 0 });
    await expect(consume(store, 10, 2_000)).resolves.toMatchObject({ retryAfterMs: 60_000 });
  });

  it("emits one spray threshold crossing for twenty distinct accounts per window", async () => {
    const store = new MemoryLoginProtectionStore(config);
    for (let index = 0; index < 19; index += 1) {
      await expect(
        consume(store, index, 1_000 + index, `source-${index}`, `account-${index}`)
      ).resolves.toMatchObject({ sprayThresholdCrossed: false });
    }

    // One source must receive the distinct identities; use a relaxed source ceiling for this case.
    const sprayStore = new MemoryLoginProtectionStore({ ...config, sourceLimit: 100 });
    for (let index = 0; index < 19; index += 1) {
      await consume(sprayStore, index, 1_000 + index, "spray-source", `account-${index}`);
    }
    await expect(consume(sprayStore, 19, 1_020, "spray-source", "account-19")).resolves.toEqual({
      distinctAccounts: 20,
      retryAfterMs: 0,
      sourceThresholdCrossed: false,
      sprayThresholdCrossed: true
    });
    await expect(
      consume(sprayStore, 20, 1_021, "spray-source", "account-20")
    ).resolves.toMatchObject({ distinctAccounts: 21, sprayThresholdCrossed: false });
    await expect(
      consume(sprayStore, 21, 601_021, "spray-source", "account-new")
    ).resolves.toMatchObject({ distinctAccounts: 1, sprayThresholdCrossed: false });
  });
});
