import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminApiClient } from "./api-client";
import { AuthLifecycle } from "./auth-lifecycle";
import { createAuthSyncEvent, type AuthSyncEvent, type AuthTransition } from "./auth-session";
import type { LoginResponse } from "./types";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function session(id: string, sessionExpiresAt = "2099-01-01T00:00:00.000Z") {
  return {
    sessionExpiresAt,
    staff: { id, email: `${id}@example.test`, roles: [], permissions: [] }
  };
}

function setup() {
  const pending: Array<{ path: string; response: ReturnType<typeof deferred<Response>> }> = [];
  const state = {
    session: null as LoginResponse | null,
    loading: true,
    error: "",
    events: [] as AuthSyncEvent[],
    transitions: [] as AuthTransition[]
  };
  vi.stubGlobal("fetch", (url: string) => {
    const response = deferred<Response>();
    pending.push({ path: new URL(url).pathname, response });
    return response.promise;
  });
  const api = new AdminApiClient(
    "https://api.test",
    () => null,
    (generation) => lifecycle.unauthorized(generation),
    () => lifecycle.getGeneration()
  );
  const lifecycle: AuthLifecycle = new AuthLifecycle(api, {
    applySession: (value) => {
      state.session = value;
    },
    clearSession: () => {
      state.session = null;
    },
    setLoading: (value) => {
      state.loading = value;
    },
    setError: (value) => {
      state.error = value;
    },
    publish: (value) => state.events.push(value),
    transition: (value) => state.transitions.push(value)
  });
  function respond(index: number, body: unknown, status = 200) {
    pending[index]!.response.resolve(new Response(JSON.stringify(body), { status }));
  }
  async function login(id = "new", expiresAt?: string) {
    const operation = lifecycle.login(`${id}@example.test`, "password", false);
    await Promise.resolve();
    respond(pending.length - 1, session(id, expiresAt), 201);
    await operation;
  }
  return { api, lifecycle, state, pending, respond, login };
}

function eventLabels(events: AuthSyncEvent[]) {
  return events.map((event) => (event.type === "login" ? "login" : event.reason));
}

function transitionLabels(transitions: AuthTransition[]) {
  return transitions.map((transition) => transition.reason ?? transition.kind);
}

afterEach(() => vi.unstubAllGlobals());

describe("Admin authentication lifecycle", () => {
  it("uses a shared serializer so a login in one tab cannot overtake another tab's logout", async () => {
    let tail: Promise<unknown> = Promise.resolve();
    const serializeMutation = <T>(operation: () => Promise<T>) => {
      const result = tail.then(operation);
      tail = result.catch(() => undefined);
      return result;
    };
    const logoutResponse = deferred<void>();
    const order: string[] = [];
    const effects = () => ({
      applySession: vi.fn(),
      clearSession: vi.fn(),
      setLoading: vi.fn(),
      setError: vi.fn(),
      publish: vi.fn(),
      transition: vi.fn(),
      serializeMutation
    });
    const logoutTab = new AuthLifecycle(
      {
        logout: async () => {
          order.push("logout-start");
          await logoutResponse.promise;
          order.push("logout-finish");
        }
      } as unknown as AdminApiClient,
      effects()
    );
    const loginTab = new AuthLifecycle(
      {
        login: async () => {
          order.push("login-start");
          return session("new");
        }
      } as unknown as AdminApiClient,
      effects()
    );

    const logout = logoutTab.logout();
    const login = loginTab.login("new@example.test", "password", false);
    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(["logout-start"]);

    logoutResponse.resolve();
    await Promise.all([logout, login]);
    expect(order).toEqual(["logout-start", "logout-finish", "login-start"]);
  });

  it("settles an initial anonymous session probe without broadcasting session loss", async () => {
    const h = setup();
    const restore = h.lifecycle.validateSession(true);
    h.respond(0, { message: "Authentication required." }, 401);
    await restore;

    expect(h.state.session).toBeNull();
    expect(h.state.loading).toBe(false);
    expect(h.state.events).toEqual([]);
    expect(transitionLabels(h.state.transitions)).toEqual(["authentication-required"]);
  });

  it("publishes session-ended only for a current authenticated session", async () => {
    const h = setup();
    await h.login("active");

    await h.lifecycle.onSessionUnauthorized({
      hadAuthenticatedSession: false,
      requestGeneration: h.lifecycle.getGeneration()
    });
    expect(eventLabels(h.state.events)).toEqual(["login"]);

    await h.lifecycle.onSessionUnauthorized({
      hadAuthenticatedSession: true,
      requestGeneration: h.lifecycle.getGeneration()
    });
    expect(eventLabels(h.state.events)).toEqual(["login", "session-ended"]);
    expect(h.state.session).toBeNull();
  });

  it("preserves active staff when session validation fails without a 401", async () => {
    const h = setup();
    await h.login("active");
    const restore = h.lifecycle.validateSession(false);
    h.respond(1, { message: "Unavailable." }, 503);
    await restore;

    expect(h.state.session?.staff.id).toBe("active");
    expect(h.state.error).toBe("auth.session.refreshFailed");
    expect(eventLabels(h.state.events)).toEqual(["login"]);
  });

  it.each([200, 401, 503])("ignores an obsolete restore %i after a newer login", async (status) => {
    const h = setup();
    const restore = h.lifecycle.validateSession(true);
    await h.login();
    h.respond(0, status === 200 ? session("old") : { message: "Old request failed." }, status);
    await restore;
    expect(h.state.session?.staff.id).toBe("new");
    expect(h.state.error).toBe("");
    expect(h.state.loading).toBe(false);
    expect(eventLabels(h.state.events)).toEqual(["login"]);
    expect(h.pending.map((request) => request.path)).toEqual(["/auth/session", "/auth/login"]);
  });

  it("rejects obsolete protected-request 401 but invalidates a current one", async () => {
    const h = setup();
    const oldRequest = h.api.get("/cms/pages");
    const oldFailure = expect(oldRequest).rejects.toMatchObject({ status: 401 });
    await h.login();
    h.respond(0, { message: "Unauthorized." }, 401);
    await oldFailure;
    expect(h.state.session?.staff.id).toBe("new");
    const currentRequest = h.api.get("/cms/pages");
    const currentFailure = expect(currentRequest).rejects.toMatchObject({ status: 401 });
    h.respond(2, { message: "Unauthorized." }, 401);
    await currentFailure;
    expect(h.state.session).toBeNull();
    expect(eventLabels(h.state.events)).toEqual(["login", "session-ended"]);
    expect(h.pending.some((request) => request.path === "/auth/logout")).toBe(false);
  });

  it("does not restore old staff while explicit logout is pending or after it finishes", async () => {
    const h = setup();
    await h.login();
    const restore = h.lifecycle.validateSession(false);
    const logout = h.lifecycle.logout();
    expect(h.state.session).toBeNull();
    await h.lifecycle.validateSession(false);
    await Promise.resolve();
    expect(h.pending.map((request) => request.path)).toEqual([
      "/auth/login",
      "/auth/session",
      "/auth/logout"
    ]);
    h.respond(1, session("old"));
    await restore;
    expect(h.state.session).toBeNull();
    h.respond(2, { message: "Logged out." }, 201);
    await logout;
    expect(h.state.session).toBeNull();
    expect(eventLabels(h.state.events)).toEqual(["login", "signed-out"]);
  });

  it("waits for explicit logout's cookie-clearing response before sending a new login", async () => {
    const h = setup();
    const logout = h.lifecycle.logout();
    await Promise.resolve();
    const login = h.lifecycle.login("new@example.test", "password", false);
    await Promise.resolve();
    expect(h.pending.map((request) => request.path)).toEqual(["/auth/logout"]);
    h.respond(0, { message: "Logged out." }, 201);
    await logout;
    await Promise.resolve();
    expect(h.pending.map((request) => request.path)).toEqual(["/auth/logout", "/auth/login"]);
    h.respond(1, session("new"), 201);
    await login;
    expect(h.state.session?.staff.id).toBe("new");
    expect(eventLabels(h.state.events)).toEqual(["signed-out", "login"]);
  });

  it("finishes an in-flight login before clearing its cookie on explicit logout", async () => {
    const h = setup();
    const login = h.lifecycle.login("new@example.test", "password", false);
    await Promise.resolve();
    const logout = h.lifecycle.logout();
    h.respond(0, session("new"), 201);
    await login;
    expect(h.state.session).toBeNull();
    await Promise.resolve();
    expect(h.pending[1]?.path).toBe("/auth/logout");
    h.respond(1, { message: "Logged out." }, 201);
    await logout;
    expect(h.state.session).toBeNull();
    expect(eventLabels(h.state.events)).toEqual(["signed-out"]);
  });

  it("keeps local logout and cross-tab notification when the logout request fails", async () => {
    const h = setup();
    await h.login();
    const logout = h.lifecycle.logout();
    const failure = expect(logout).rejects.toMatchObject({ status: 503 });
    expect(h.state.session).toBeNull();
    expect(eventLabels(h.state.events)).toEqual(["login", "signed-out"]);
    await Promise.resolve();
    h.respond(1, { message: "Unavailable." }, 503);
    await failure;
    expect(h.state.session).toBeNull();
    expect(eventLabels(h.state.events)).toEqual(["login", "signed-out"]);
    await h.login("retry");
    expect(h.state.session?.staff.id).toBe("retry");
  });

  it("expires current staff without a cookie write and ignores an obsolete expiry", async () => {
    const h = setup();
    const expiredAt = "2000-01-01T00:00:00.000Z";
    await h.login("old", expiredAt);
    h.lifecycle.expire(expiredAt);
    expect(h.state.session).toBeNull();
    expect(eventLabels(h.state.events)).toEqual(["login", "session-expired"]);
    await h.login();
    h.lifecycle.expire(expiredAt);
    h.lifecycle.expire("2099-01-01T00:00:00.000Z");
    expect(h.state.session?.staff.id).toBe("new");
    expect(h.pending.every((request) => request.path === "/auth/login")).toBe(true);
  });

  it.each(["signed-out", "session-ended"] as const)(
    "invalidates pending restores on cross-tab %s without rebroadcasting",
    async (reason) => {
      const h = setup();
      await h.login();
      const restore = h.lifecycle.validateSession(false);
      h.lifecycle.applyRemote(createAuthSyncEvent("session-cleared", reason));
      h.respond(1, session("old"));
      await restore;
      expect(h.state.session).toBeNull();
      expect(eventLabels(h.state.events)).toEqual(["login"]);
      expect(h.state.transitions.at(-1)).toMatchObject({ origin: "remote", reason });
    }
  );

  it("restores the shared cookie after cross-tab login", async () => {
    const h = setup();
    const sync = h.lifecycle.applyRemote(createAuthSyncEvent("login"));
    expect(h.pending[0]?.path).toBe("/auth/session");
    h.respond(0, session("shared"));
    await sync;
    expect(h.state.session?.staff.id).toBe("shared");
    expect(h.state.events).toEqual([]);
    expect(h.state.transitions.at(-1)).toMatchObject({ kind: "login", origin: "remote" });
  });

  it.each([200, 401])(
    "preserves the editing session until cross-tab revalidation returns %i",
    async (status) => {
      const h = setup();
      await h.login("editing");
      const oldRestore = h.lifecycle.validateSession(false);
      const sync = h.lifecycle.applyRemote(createAuthSyncEvent("login"));
      expect(h.state.session?.staff.id).toBe("editing");
      expect(h.state.loading).toBe(false);
      h.respond(1, session("obsolete"));
      await oldRestore;
      expect(h.state.session?.staff.id).toBe("editing");
      h.respond(2, status === 200 ? session("shared") : { message: "Unauthorized." }, status);
      await sync;
      expect(h.state.session?.staff.id ?? null).toBe(status === 200 ? "shared" : null);
      expect(h.state.loading).toBe(false);
      expect(eventLabels(h.state.events)).toEqual(["login"]);
    }
  );

  it.each(["login", "logout"] as const)(
    "restores cross-tab login after a pending local %s settles",
    async (mutation) => {
      const h = setup();
      const operation =
        mutation === "login"
          ? h.lifecycle.login("local@example.test", "password", false)
          : h.lifecycle.logout();
      await Promise.resolve();
      const sync = h.lifecycle.applyRemote(createAuthSyncEvent("login"));
      expect(h.state.loading).toBe(true);
      expect(h.pending.map((request) => request.path)).toEqual([`/auth/${mutation}`]);
      h.respond(0, mutation === "login" ? session("local") : { message: "Logged out." }, 201);
      await operation;
      await Promise.resolve();
      expect(h.pending[1]?.path).toBe("/auth/session");
      expect(h.state.session).toBeNull();
      expect(h.state.loading).toBe(true);
      h.respond(
        1,
        mutation === "login" ? session("shared") : { message: "Unauthorized." },
        mutation === "login" ? 200 : 401
      );
      await sync;
      expect(h.state.session?.staff.id ?? null).toBe(mutation === "login" ? "shared" : null);
      expect(h.state.loading).toBe(false);
    }
  );

  it("cancels a deferred cross-tab restore when a newer explicit logout supersedes it", async () => {
    const h = setup();
    const login = h.lifecycle.login("local@example.test", "password", false);
    await Promise.resolve();
    const sync = h.lifecycle.applyRemote(createAuthSyncEvent("login"));
    const logout = h.lifecycle.logout();
    h.respond(0, session("local"), 201);
    await login;
    await Promise.resolve();
    h.respond(1, { message: "Logged out." }, 201);
    await logout;
    await sync;
    expect(h.pending.map((request) => request.path)).toEqual(["/auth/login", "/auth/logout"]);
    expect(h.state.session).toBeNull();
    expect(h.state.loading).toBe(false);
  });

  it("completes initial loading when a newer focus restore supersedes the initial restore", async () => {
    const h = setup();
    const initial = h.lifecycle.validateSession(true);
    const latest = h.lifecycle.validateSession(false);
    h.respond(1, session("latest"));
    await latest;
    h.respond(0, session("old"));
    await initial;
    expect(h.state.session?.staff.id).toBe("latest");
    expect(h.state.loading).toBe(false);
  });
});
