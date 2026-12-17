import { describe, it, expect, vi } from "vitest";
import { MfaService } from "./mfa.service.js";
import { base32, matchCounter, totp, recoveryHash, seal, unseal } from "./totp.js";

const secret = "a".repeat(32);
const seed = Buffer.from("12345678901234567890");
const staffId = "staff";
const step = 1234567890;

describe("staff second factor", () => {
  it("matches RFC 6238 SHA1 vectors with six digits and refuses a replay", () => {
    expect(base32(Buffer.from("foo"))).toBe("MZXW6");
    expect(totp(seed, 1)).toBe("287082");
    expect(matchCounter(seed, "287082", -1, 59000)).toBe(1);
    expect(matchCounter(seed, "287082", 1, 59000)).toBeNull();
    expect(matchCounter(seed, "287082", -1, 120000)).toBeNull();
    expect(totp(seed, step / 30)).toBe("005924");
  });
  it("binds the encrypted seed and recovery codes to the user", () => {
    const cipher = seal(seed, secret, staffId);
    expect(unseal(cipher, secret, staffId)).toEqual(seed);
    expect(() => unseal(cipher, secret, "other")).toThrow();
    expect(() => unseal(cipher, secret.slice(1), staffId)).toThrow();
    expect(recoveryHash(secret, staffId, "a")).not.toBe(recoveryHash(secret, "other", "a"));
  });
  it.each(["backup", "totp"])("allows a single concurrent claim for %s", async (kind) => {
    const backup = "ab".repeat(10);
    const code =
      kind === "backup" ? backup.toUpperCase() : totp(seed, Math.floor(Date.now() / 30000));
    const row = {
      enabledAt: new Date(),
      version: 4,
      lastCounter: -1,
      encryptedSeed: seal(seed, secret, staffId),
      recovery: [recoveryHash(secret, staffId, backup)]
    };
    const updateMany = vi.fn().mockResolvedValueOnce({ count: 1 }).mockResolvedValue({ count: 0 });
    const db = { staffMfa: { findUnique: async () => row, updateMany } };
    const write = vi.fn();
    type Inputs = ConstructorParameters<typeof MfaService>;
    const service = new MfaService(
      db as unknown as Inputs[0],
      { get: () => secret } as unknown as Inputs[1],
      { write } as unknown as Inputs[2]
    );
    expect(await service.verify(staffId)).toBe("required");
    expect(await service.verify(staffId, "bad")).toBe("invalid");
    expect(updateMany).not.toHaveBeenCalled();
    expect(
      await Promise.all([service.verify(staffId, code), service.verify(staffId, code)])
    ).toEqual(["ok", "invalid"]);
    expect(updateMany).toHaveBeenCalledWith({
      where: { staffId, version: 4, enabledAt: { not: null } },
      data: {
        version: { increment: 1 },
        ...(kind === "backup" ? { recovery: [] } : { lastCounter: expect.any(Number) })
      }
    });
    expect(write).toHaveBeenCalledTimes(kind === "backup" ? 1 : 0);
  });
});
