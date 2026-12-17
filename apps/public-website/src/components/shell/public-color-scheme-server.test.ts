import { beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock } = vi.hoisted(() => ({ cookiesMock: vi.fn() }));

vi.mock("next/headers", () => ({ cookies: cookiesMock }));

import { readPublicColorScheme } from "./public-color-scheme-server";

function cookieStore(value: string | undefined) {
  return {
    get: vi.fn(() => (value === undefined ? undefined : { value }))
  };
}

describe("readPublicColorScheme", () => {
  beforeEach(() => {
    cookiesMock.mockReset();
  });

  it.each([undefined, "sepia", "DARK", ""])(
    "defaults a missing or invalid cookie value %s to system",
    async (value) => {
      cookiesMock.mockResolvedValue(cookieStore(value));
      await expect(readPublicColorScheme()).resolves.toBe("system");
    }
  );

  it.each(["light", "dark", "system"] as const)(
    "returns the validated %s preference",
    async (value) => {
      const store = cookieStore(value);
      cookiesMock.mockResolvedValue(store);

      await expect(readPublicColorScheme()).resolves.toBe(value);
      expect(store.get).toHaveBeenCalledWith("taskedin.public.color-scheme.v1");
    }
  );
});
