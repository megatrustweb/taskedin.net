"use client";

import { useEffect, useRef, type PropsWithChildren } from "react";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminTranslator } from "../../i18n/translator";
import type { AuthTransition } from "../../lib/auth-session";
import { useAuth } from "../../lib/auth-context";
import { useSnackbar, type SnackbarInput } from "../snackbar-provider";

export function authTransitionNotification(
  transition: AuthTransition,
  translate: AdminTranslator["t"]
): SnackbarInput {
  if (transition.kind === "login") {
    return {
      title: translate(
        transition.origin === "remote" ? "auth.session.signedInRemote" : "auth.session.signedIn"
      ),
      tone: "success"
    };
  }

  switch (transition.reason) {
    case "signed-out":
      return { title: translate("auth.session.signedOut"), tone: "info" };
    case "session-expired":
      return { title: translate("auth.session.expired"), tone: "warning" };
    case "session-ended":
      return { title: translate("auth.session.ended"), tone: "warning" };
    default:
      return { title: translate("auth.session.authenticationRequired"), tone: "info" };
  }
}

export function notifyAuthTransitionOnce(
  transition: AuthTransition | null,
  shownNonce: { current: string | null },
  notify: (input: SnackbarInput) => number,
  translate: AdminTranslator["t"]
) {
  if (!transition || shownNonce.current === transition.nonce) return false;
  shownNonce.current = transition.nonce;
  notify(authTransitionNotification(transition, translate));
  return true;
}

export function AuthSessionFeedback({ children }: PropsWithChildren) {
  const { t } = useAdminI18n();
  const { transition } = useAuth();
  const { notify } = useSnackbar();
  const shownNonce = useRef<string | null>(null);

  useEffect(() => {
    notifyAuthTransitionOnce(transition, shownNonce, notify, t);
  }, [notify, t, transition]);

  return children;
}
