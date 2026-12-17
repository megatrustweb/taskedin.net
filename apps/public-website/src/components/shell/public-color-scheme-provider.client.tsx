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
  cancelPublicThemeTransition,
  clearPublicThemeReveal,
  preparePublicThemeReveal,
  serializePublicColorSchemeCookie,
  shouldAnimatePublicColorScheme,
  type PublicColorSchemePreference,
  type PublicThemeRevealOrigin
} from "../../lib/public-color-scheme";

export interface PublicColorSchemeContextValue {
  preference: PublicColorSchemePreference;
  setPreference(preference: PublicColorSchemePreference, origin?: PublicThemeRevealOrigin): void;
}

const PublicColorSchemeContext = createContext<PublicColorSchemeContextValue | null>(null);

function mediaQueryMatches(query: string) {
  return typeof window.matchMedia === "function" && window.matchMedia(query).matches;
}

export function PublicColorSchemeProvider({
  children,
  initialPreference
}: Readonly<{ children: ReactNode; initialPreference: PublicColorSchemePreference }>) {
  const [preference, setCurrentPreference] = useState(initialPreference);
  const activeTransitionRef = useRef<Readonly<{ id: string; transition: ViewTransition }> | null>(
    null
  );
  const transitionSequenceRef = useRef(0);

  const setPreference = useCallback(
    (nextPreference: PublicColorSchemePreference, origin?: PublicThemeRevealOrigin) => {
      const root = document.documentElement;
      const activeTransition = activeTransitionRef.current;
      if (activeTransition) {
        activeTransitionRef.current = null;
        cancelPublicThemeTransition(
          {
            id: activeTransition.id,
            skipTransition: () => activeTransition.transition.skipTransition()
          },
          (id) => clearPublicThemeReveal(root, id)
        );
      }

      if (nextPreference === preference) return;

      const commitPreference = () => {
        setCurrentPreference(nextPreference);
        root.dataset.publicColorScheme = nextPreference;
        try {
          document.cookie = serializePublicColorSchemeCookie(nextPreference, {
            secure: window.location.protocol === "https:"
          });
        } catch {
          // Keep the current-page state even when browser persistence is unavailable.
        }
      };

      const shouldAnimate = shouldAnimatePublicColorScheme({
        currentPreference: preference,
        nextPreference,
        origin,
        reducedMotion: mediaQueryMatches("(prefers-reduced-motion: reduce)"),
        supportsViewTransitions: typeof document.startViewTransition === "function",
        systemPrefersDark: mediaQueryMatches("(prefers-color-scheme: dark)")
      });

      if (!shouldAnimate || !origin) {
        commitPreference();
        return;
      }

      const transitionId = `public-theme-${++transitionSequenceRef.current}`;
      preparePublicThemeReveal(root, {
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
        clearPublicThemeReveal(root, transitionId);
        commitPreference();
        return;
      }

      activeTransitionRef.current = { id: transitionId, transition };
      void transition.finished
        .finally(() => {
          clearPublicThemeReveal(root, transitionId);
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
    <PublicColorSchemeContext.Provider value={value}>{children}</PublicColorSchemeContext.Provider>
  );
}

export function usePublicColorScheme() {
  const context = useContext(PublicColorSchemeContext);
  if (!context) {
    throw new Error("usePublicColorScheme must be used within PublicColorSchemeProvider.");
  }
  return context;
}
