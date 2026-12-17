import { ApiClientError, type AdminApiClient } from "./api-client";
import {
  createAuthSyncEvent,
  createAuthTransition,
  millisecondsUntilSessionExpiry,
  type AuthSyncEvent,
  type AuthTransition,
  type SessionClearedReason
} from "./auth-session";
import type { LoginResponse } from "./types";

interface AuthLifecycleEffects {
  applySession: (session: LoginResponse) => void;
  clearSession: () => void;
  setLoading: (loading: boolean) => void;
  setError: (message: string) => void;
  publish: (event: AuthSyncEvent) => void;
  transition: (transition: AuthTransition) => void;
  serializeMutation?: <T>(operation: () => Promise<T>) => Promise<T>;
}

interface SessionUnauthorizedInput {
  hadAuthenticatedSession: boolean;
  requestGeneration: number;
  origin?: AuthTransition["origin"];
  nonce?: string;
  publish?: boolean;
}

interface SessionValidationContext {
  origin: AuthTransition["origin"];
  nonce?: string;
  publishUnauthorized: boolean;
}

const localValidation: SessionValidationContext = {
  origin: "local",
  publishUnauthorized: true
};

/** Owns auth request ordering independently of React rendering and effect timing. */
export class AuthLifecycle {
  private generation = 0;
  private restoreSequence = 0;
  private pendingMutations = 0;
  private mutations: Promise<unknown> = Promise.resolve();
  private session: LoginResponse | null = null;

  constructor(
    readonly api: AdminApiClient,
    private readonly effects: AuthLifecycleEffects
  ) {}

  getGeneration = () => this.generation;

  private invalidate() {
    this.generation += 1;
    this.session = null;
    this.effects.clearSession();
    this.effects.setLoading(false);
  }

  private apply(session: LoginResponse) {
    this.session = session;
    this.effects.applySession(session);
  }

  private emitLogin(event: Extract<AuthSyncEvent, { type: "login" }>, origin: "local" | "remote") {
    this.effects.transition(createAuthTransition("login", origin, undefined, event.nonce));
    if (origin === "local") this.effects.publish(event);
  }

  private clearAuthenticatedSession(
    reason: SessionClearedReason,
    origin: AuthTransition["origin"],
    publish: boolean,
    nonce?: string
  ) {
    this.invalidate();
    const event = publish ? createAuthSyncEvent("session-cleared", reason) : null;
    this.effects.transition(
      createAuthTransition("session-cleared", origin, reason, event?.nonce ?? nonce)
    );
    if (event) this.effects.publish(event);
  }

  onSessionUnauthorized = ({
    hadAuthenticatedSession,
    requestGeneration,
    origin = "local",
    nonce,
    publish = origin === "local"
  }: SessionUnauthorizedInput) => {
    if (requestGeneration !== this.generation || this.pendingMutations > 0) return;

    if (!hadAuthenticatedSession) {
      if (this.session) return;
      this.effects.setLoading(false);
      this.effects.transition(
        createAuthTransition("authentication-required", origin, "authentication-required", nonce)
      );
      return;
    }

    if (!this.session) return;
    this.clearAuthenticatedSession("session-ended", origin, publish, nonce);
  };

  unauthorized = (generation: number) => {
    this.onSessionUnauthorized({
      hadAuthenticatedSession: this.session !== null,
      requestGeneration: generation
    });
  };

  expire = (expiresAt: string) => {
    if (
      this.session?.sessionExpiresAt !== expiresAt ||
      millisecondsUntilSessionExpiry(expiresAt) > 0
    )
      return;
    this.clearAuthenticatedSession("session-expired", "local", true);
  };

  validateSession = async (
    showLoading: boolean,
    context: SessionValidationContext = localValidation
  ) => {
    if (this.pendingMutations > 0) return false;
    const generation = this.generation;
    const sequence = ++this.restoreSequence;
    const hadAuthenticatedSession = this.session !== null;
    const isCurrent = () => generation === this.generation && sequence === this.restoreSequence;
    let restored = false;
    if (showLoading) this.effects.setLoading(true);
    try {
      const session = await this.api.session();
      if (isCurrent()) {
        this.apply(session);
        restored = true;
      }
    } catch (error) {
      if (!isCurrent()) return false;
      if (error instanceof ApiClientError && error.status === 401) {
        this.onSessionUnauthorized({
          hadAuthenticatedSession,
          requestGeneration: generation,
          origin: context.origin,
          nonce: context.nonce,
          publish: context.publishUnauthorized
        });
      } else {
        this.effects.setError("auth.session.refreshFailed");
      }
    } finally {
      if (isCurrent()) this.effects.setLoading(false);
    }
    return restored;
  };

  private mutate<T>(operation: () => Promise<T>) {
    this.pendingMutations += 1;
    const result = this.mutations
      .then(() =>
        this.effects.serializeMutation ? this.effects.serializeMutation(operation) : operation()
      )
      .finally(() => {
        this.pendingMutations -= 1;
      });
    this.mutations = result.catch(() => undefined);
    return result;
  }

  login = (email: string, password: string, rememberMe: boolean, code?: string) => {
    const generation = ++this.generation;
    this.effects.setLoading(false);
    return this.mutate(async () => {
      const session = await this.api.login(email, password, rememberMe, code);
      if (generation !== this.generation) return;
      this.generation += 1;
      this.apply(session);
      this.emitLogin(createAuthSyncEvent("login"), "local");
    });
  };

  logout = () => {
    this.clearAuthenticatedSession("signed-out", "local", true);
    return this.mutate(async () => {
      await this.api.logout();
    });
  };

  applyRemote = async (event: AuthSyncEvent) => {
    if (event.type === "session-cleared") {
      this.clearAuthenticatedSession(event.reason, "remote", false, event.nonce);
      return;
    }

    const generation = ++this.generation;
    // Keep an authenticated editing subtree mounted while revalidating a shared
    // login. Anonymous tabs stay loading until the cookie has been checked.
    if (!this.session) this.effects.setLoading(true);
    while (this.pendingMutations > 0) {
      await this.mutations;
      if (generation !== this.generation) return;
    }
    const restored = await this.validateSession(false, {
      origin: "remote",
      nonce: event.nonce,
      publishUnauthorized: false
    });
    if (restored && generation === this.generation) this.emitLogin(event, "remote");
  };
}
