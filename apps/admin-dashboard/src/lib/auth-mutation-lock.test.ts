import { describe, expect, it } from "vitest";

import { runWithAuthMutationLock, type AuthMutationLockManager } from "./auth-mutation-lock";

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

describe("runWithAuthMutationLock", () => {
  it("serializes cookie-changing authentication requests across tabs", async () => {
    let tail: Promise<unknown> = Promise.resolve();
    const lockManager: AuthMutationLockManager = {
      request<T>(_name: string, operation: () => Promise<T>) {
        const result = tail.then(operation) as Promise<T>;
        tail = result.catch(() => undefined);
        return result;
      }
    };
    const logoutResponse = deferred();
    const order: string[] = [];

    const logout = runWithAuthMutationLock(async () => {
      order.push("logout-start");
      await logoutResponse.promise;
      order.push("logout-finish");
    }, lockManager);
    const login = runWithAuthMutationLock(async () => {
      order.push("login-start");
    }, lockManager);

    await Promise.resolve();
    expect(order).toEqual(["logout-start"]);
    logoutResponse.resolve();
    await Promise.all([logout, login]);
    expect(order).toEqual(["logout-start", "logout-finish", "login-start"]);
  });
});
