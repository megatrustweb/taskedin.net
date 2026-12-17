import { describe, expect, it, vi } from "vitest";

import type { AuthTransition } from "../../lib/auth-session";
import { createAdminTranslator } from "../../i18n/translator";
import { authTransitionNotification, notifyAuthTransitionOnce } from "./auth-session-feedback";

function transition(
  kind: AuthTransition["kind"],
  reason?: AuthTransition["reason"],
  origin: AuthTransition["origin"] = "local",
  nonce = `${kind}-${reason ?? "none"}-${origin}`
): AuthTransition {
  return { kind, nonce, origin, ...(reason ? { reason } : {}) };
}

describe("AuthSessionFeedback", () => {
  const en = createAdminTranslator("en").t;
  const ar = createAdminTranslator("ar").t;

  it.each([
    [transition("authentication-required", "authentication-required"), "Sign in to continue"],
    [transition("session-cleared", "signed-out"), "Signed out"],
    [transition("session-cleared", "session-expired"), "Session expired"],
    [transition("session-cleared", "session-ended"), "Session ended"],
    [transition("login"), "Signed in"],
    [transition("login", undefined, "remote"), "Signed in in another tab"]
  ] as const)("maps an auth transition to %s", (value, title) => {
    expect(authTransitionNotification(value, en)).toMatchObject({ title });
  });

  it("maps session expiry to professional Arabic copy", () => {
    expect(
      authTransitionNotification(transition("session-cleared", "session-expired"), ar)
    ).toMatchObject({
      title: "انتهت صلاحية الجلسة"
    });
  });

  it("notifies once per nonce while allowing a later transition", () => {
    const notify = vi.fn();
    const shown = { current: null as string | null };
    const expired = transition("session-cleared", "session-expired", "local", "expired-1");

    notifyAuthTransitionOnce(expired, shown, notify, en);
    notifyAuthTransitionOnce(expired, shown, notify, en);
    expect(notify).toHaveBeenCalledTimes(1);

    notifyAuthTransitionOnce(
      transition("login", undefined, "remote", "login-2"),
      shown,
      notify,
      en
    );
    expect(notify).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: "Signed in in another tab" })
    );
  });
});
