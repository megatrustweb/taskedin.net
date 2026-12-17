"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { AdminApiClient } from "./api-client";
import { AuthLifecycle } from "./auth-lifecycle";
import { runWithAuthMutationLock } from "./auth-mutation-lock";
import {
  authSyncChannelName,
  authSyncStorageKey,
  millisecondsUntilSessionExpiry,
  parseAuthSyncEvent,
  type AuthSyncEvent,
  type AuthTransition
} from "./auth-session";
import type { AuthenticatedStaff, LoginResponse } from "./types";

const maximumTimeoutMilliseconds = 2_147_000_000;
const legacyTokenKey = "taskedin_admin_token";

interface AuthContextValue {
  api: AdminApiClient;
  staff: AuthenticatedStaff | null;
  isLoading: boolean;
  authError: string | null;
  transition: AuthTransition | null;
  login: (email: string, password: string, rememberMe: boolean, code?: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [staff, setStaff] = useState<AuthenticatedStaff | null>(null);
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [transition, setTransition] = useState<AuthTransition | null>(null);
  const authChannelRef = useRef<BroadcastChannel | null>(null);

  const clearSession = useCallback(() => {
    setStaff(null);
    setSessionExpiresAt(null);
  }, []);

  const publishAuthEvent = useCallback((event: AuthSyncEvent) => {
    if (authChannelRef.current) {
      authChannelRef.current.postMessage(event);
      return;
    }

    try {
      window.localStorage.setItem(authSyncStorageKey, JSON.stringify(event));
    } catch {
      // The session still works when browser privacy settings disable local storage.
    }
  }, []);

  const applySession = useCallback((session: LoginResponse) => {
    setStaff(session.staff);
    setSessionExpiresAt(session.sessionExpiresAt);
    setAuthError(null);
  }, []);

  const lifecycle = useMemo(() => {
    const api = new AdminApiClient(
      undefined,
      () => null,
      (generation) => lifecycle.unauthorized(generation),
      () => lifecycle.getGeneration()
    );
    const lifecycle: AuthLifecycle = new AuthLifecycle(api, {
      applySession,
      clearSession,
      setLoading: setIsLoading,
      setError: setAuthError,
      publish: publishAuthEvent,
      transition: setTransition,
      serializeMutation: runWithAuthMutationLock
    });
    return lifecycle;
  }, [applySession, clearSession, publishAuthEvent]);
  const { api, login, logout, validateSession } = lifecycle;

  const refresh = useCallback(async () => {
    await validateSession(false);
  }, [validateSession]);

  useEffect(() => {
    const handleEvent = (value: unknown) => {
      const event = parseAuthSyncEvent(value);
      if (!event) return;
      void lifecycle.applyRemote(event);
    };

    const channel =
      typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(authSyncChannelName);
    authChannelRef.current = channel;
    if (channel) channel.onmessage = (event: MessageEvent<unknown>) => handleEvent(event.data);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === authSyncStorageKey && event.newValue) handleEvent(event.newValue);
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      authChannelRef.current = null;
      channel?.close();
      window.removeEventListener("storage", handleStorage);
    };
  }, [lifecycle]);

  useEffect(() => {
    window.localStorage.removeItem(legacyTokenKey);
    window.sessionStorage.removeItem(legacyTokenKey);
    void validateSession(true);
  }, [validateSession]);

  useEffect(() => {
    if (!sessionExpiresAt) return;
    let timeoutId: ReturnType<typeof setTimeout>;

    const scheduleExpiry = () => {
      const remaining = millisecondsUntilSessionExpiry(sessionExpiresAt);
      if (remaining <= 0) {
        lifecycle.expire(sessionExpiresAt);
        return;
      }
      timeoutId = setTimeout(scheduleExpiry, Math.min(remaining, maximumTimeoutMilliseconds));
    };

    scheduleExpiry();
    return () => clearTimeout(timeoutId);
  }, [lifecycle, sessionExpiresAt]);

  useEffect(() => {
    if (!staff) return;
    const revalidateVisibleSession = () => {
      if (document.visibilityState === "visible") void validateSession(false);
    };
    window.addEventListener("focus", revalidateVisibleSession);
    document.addEventListener("visibilitychange", revalidateVisibleSession);
    return () => {
      window.removeEventListener("focus", revalidateVisibleSession);
      document.removeEventListener("visibilitychange", revalidateVisibleSession);
    };
  }, [staff, validateSession]);

  const value = useMemo(
    () => ({ api, staff, isLoading, authError, transition, login, logout, refresh }),
    [api, staff, isLoading, authError, transition, login, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Standalone previews can render from public data without an admin provider.
export function useOptionalAdminApi() {
  return useContext(AuthContext)?.api;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}
