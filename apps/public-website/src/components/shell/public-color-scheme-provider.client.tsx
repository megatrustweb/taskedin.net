"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode
} from "react";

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

// Changing a root context also forces React to visit suspended sections that
// have not hydrated yet. Only the appearance control needs to subscribe.
function preferenceStore(initial: PublicColorSchemePreference) {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    getSnapshot: () => current,
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    update(next: PublicColorSchemePreference) {
      current = next;
      listeners.forEach((listener) => listener());
    }
  };
}

const PublicColorSchemeContext = createContext<{
  store: ReturnType<typeof preferenceStore>;
  setPreference: PublicColorSchemeContextValue["setPreference"];
} | null>(null);

function mediaQueryMatches(query: string) {
  return typeof window.matchMedia === "function" && window.matchMedia(query).matches;
}

export function PublicColorSchemeProvider({
  children,
  initialPreference
}: Readonly<{ children: ReactNode; initialPreference: PublicColorSchemePreference }>) {
  const [store] = useState(() => preferenceStore(initialPreference));
  const activeTransitionRef = useRef<Readonly<{ id: string; transition: ViewTransition }> | null>(
    null
  );
  const transitionSequenceRef = useRef(0);

  const setPreference = useCallback(
    (nextPreference: PublicColorSchemePreference, origin?: PublicThemeRevealOrigin) => {
      const root = document.documentElement;
      const requestId = ++transitionSequenceRef.current;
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

      const preference = store.getSnapshot();
      if (nextPreference === preference) return;

      const commitPreference = () => {
        if (transitionSequenceRef.current !== requestId) return;
        root.dataset.publicColorScheme = nextPreference;
        store.update(nextPreference);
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

      const transitionId = `public-theme-${requestId}`;
      preparePublicThemeReveal(root, {
        id: transitionId,
        origin,
        viewport: { height: window.innerHeight, width: window.innerWidth }
      });

      let transition: ViewTransition;
      try {
        transition = document.startViewTransition(commitPreference);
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
    [store]
  );

  const value = useMemo(() => ({ store, setPreference }), [store, setPreference]);
  return (
    <PublicColorSchemeContext.Provider value={value}>{children}</PublicColorSchemeContext.Provider>
  );
}

export function usePublicColorScheme() {
  const context = useContext(PublicColorSchemeContext);
  if (!context) {
    throw new Error("usePublicColorScheme must be used within PublicColorSchemeProvider.");
  }
  const { store, setPreference } = context;
  const preference = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot
  );
  return { preference, setPreference };
}
