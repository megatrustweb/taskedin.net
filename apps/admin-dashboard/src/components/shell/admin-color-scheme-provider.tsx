"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { flushSync } from "react-dom";

import {
  clearAdminThemeReveal,
  prepareAdminThemeReveal,
  shouldAnimateAdminColorScheme,
  transitionAdminColorScheme,
  type AdminColorSchemePreference,
  type AdminThemeRevealOrigin
} from "./admin-color-scheme";

export interface AdminColorSchemeContextValue {
  preference: AdminColorSchemePreference;
  setPreference(preference: AdminColorSchemePreference, origin?: AdminThemeRevealOrigin): void;
}

const AdminColorSchemeContext = createContext<AdminColorSchemeContextValue | null>(null);

export function AdminColorSchemeProvider({
  children,
  initialPreference
}: Readonly<{ children: ReactNode; initialPreference: AdminColorSchemePreference }>) {
  const [preference, setCurrentPreference] = useState(initialPreference);
  const activeTransitionRef = useRef<Readonly<{ id: string; transition: ViewTransition }> | null>(
    null
  );
  const transitionSequenceRef = useRef(0);
  const setPreference = useCallback(
    (nextPreference: AdminColorSchemePreference, origin?: AdminThemeRevealOrigin) => {
      if (nextPreference === preference) return;

      const root = document.documentElement;
      const commitPreference = () => {
        transitionAdminColorScheme(nextPreference, {
          documentElement: root,
          secure: window.location.protocol === "https:",
          setCurrentPreference,
          writeCookie: (value) => {
            document.cookie = value;
          }
        });
      };
      const shouldAnimate =
        origin !== undefined &&
        shouldAnimateAdminColorScheme({
          currentPreference: preference,
          nextPreference,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          supportsViewTransitions: typeof document.startViewTransition === "function",
          systemPrefersDark: window.matchMedia("(prefers-color-scheme: dark)").matches
        });

      const activeTransition = activeTransitionRef.current;
      if (activeTransition) {
        activeTransition.transition.skipTransition();
        clearAdminThemeReveal(root, activeTransition.id);
        activeTransitionRef.current = null;
      }

      if (!shouldAnimate || !origin) {
        commitPreference();
        return;
      }

      const transitionId = `admin-theme-${++transitionSequenceRef.current}`;
      prepareAdminThemeReveal(root, {
        id: transitionId,
        origin,
        viewport: { height: window.innerHeight, width: window.innerWidth }
      });

      let transition: ViewTransition;
      try {
        transition = document.startViewTransition(() => {
          flushSync(commitPreference);
        });
      } catch {
        clearAdminThemeReveal(root, transitionId);
        commitPreference();
        return;
      }

      activeTransitionRef.current = { id: transitionId, transition };
      void transition.finished
        .finally(() => {
          clearAdminThemeReveal(root, transitionId);
          if (activeTransitionRef.current?.id === transitionId) {
            activeTransitionRef.current = null;
          }
        })
        .catch(() => undefined);
    },
    [preference]
  );
  const value = useMemo(() => ({ preference, setPreference }), [preference, setPreference]);

  return (
    <AdminColorSchemeContext.Provider value={value}>{children}</AdminColorSchemeContext.Provider>
  );
}

export function useAdminColorScheme() {
  const context = useContext(AdminColorSchemeContext);
  if (!context) {
    throw new Error("useAdminColorScheme must be used within AdminColorSchemeProvider.");
  }
  return context;
}
