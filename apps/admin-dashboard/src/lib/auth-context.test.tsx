import { setImmediate } from "node:timers/promises";
import type * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "./auth-context";

const effects = vi.hoisted(() => [] as Array<() => void | (() => void)>);
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof React>()),
  useEffect: (effect: () => void | (() => void)) => effects.push(effect)
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

afterEach(() => {
  effects.length = 0;
  vi.unstubAllGlobals();
});

describe("AuthProvider fresh-browser login", () => {
  it.each(["before", "after"])(
    "keeps the login cookie when initial 401 arrives %s login",
    async (order) => {
      const restore = deferred<Response>();
      const logout = deferred<Response>();
      const requests: string[] = [];
      const authWrites: string[] = [];
      let cookie: string | null = null;
      vi.stubGlobal("fetch", async (url: string) => {
        const request = new URL(url, "https://admin.example.test");
        expect(request.origin).toBe("https://admin.example.test");
        const path = request.pathname;
        requests.push(path);
        if (path.endsWith("/session")) return restore.promise;
        if (path.endsWith("/logout")) {
          const response = await logout.promise;
          cookie = null;
          return response;
        }
        if (path.endsWith("/login")) {
          cookie = "new-session";
          return new Response(
            JSON.stringify({
              sessionExpiresAt: "2099-01-01T00:00:00.000Z",
              staff: { id: "new", email: "new@example.test", roles: [], permissions: [] }
            }),
            { status: 201 }
          );
        }
        throw new Error(`Unexpected request ${path}`);
      });
      const storage = {
        removeItem: () => undefined,
        setItem: (key: string, value: string) => {
          if (key === "taskedin_admin_auth_event") authWrites.push(value);
        }
      };
      vi.stubGlobal("BroadcastChannel", undefined);
      vi.stubGlobal("window", {
        localStorage: storage,
        sessionStorage: storage,
        addEventListener: () => undefined,
        removeEventListener: () => undefined
      });
      let auth!: ReturnType<typeof useAuth>;
      function CaptureAuth() {
        auth = useAuth();
        return null;
      }
      renderToStaticMarkup(
        <AuthProvider>
          <CaptureAuth />
        </AuthProvider>
      );
      const cleanups = effects.map((effect) => effect());
      const failRestore = async () => {
        restore.resolve(
          new Response(JSON.stringify({ message: "Authentication required." }), { status: 401 })
        );
        await setImmediate();
      };
      try {
        if (order === "before") await failRestore();
        await auth.login("new@example.test", "password", false);
        if (order === "after") await failRestore();
        logout.resolve(new Response(JSON.stringify({ message: "Logged out." }), { status: 201 }));
        await setImmediate();

        expect(cookie).toBe("new-session");
        expect(requests.filter((path) => path.endsWith("/logout"))).toEqual([]);
        expect(authWrites).toHaveLength(1);
        expect(Object.keys(JSON.parse(authWrites[0]!) as object).sort()).toEqual([
          "nonce",
          "timestamp",
          "type",
          "version"
        ]);
      } finally {
        cleanups.forEach((cleanup) => cleanup?.());
      }
    }
  );
});
