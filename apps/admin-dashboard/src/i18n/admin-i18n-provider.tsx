"use client";

import { useRouter } from "next/navigation";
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

import { getAdminDirection, type AdminLocale } from "./admin-locale";
import { serializeAdminLocaleCookie } from "./admin-locale-cookie";
import { createAdminTranslator, type AdminTranslator } from "./translator";

export interface AdminI18nContextValue extends AdminTranslator {
  setLocale(locale: AdminLocale): void;
}

export const AdminI18nContext = createContext<AdminI18nContextValue | null>(null);
const defaultAdminI18nContext: AdminI18nContextValue = {
  ...createAdminTranslator("en"),
  setLocale: () => undefined
};

type AdminLocaleTransitionRoot = {
  dataset: {
    adminLocaleTransition?: string;
    adminLocaleTransitionId?: string;
  };
};

export function shouldAnimateAdminLocaleChange({
  reducedMotion,
  supportsViewTransitions
}: Readonly<{ reducedMotion: boolean; supportsViewTransitions: boolean }>) {
  return !reducedMotion && supportsViewTransitions;
}

export function prepareAdminLocaleTransition(
  root: AdminLocaleTransitionRoot,
  { id, locale }: Readonly<{ id: string; locale: AdminLocale }>
) {
  root.dataset.adminLocaleTransition = getAdminDirection(locale) === "rtl" ? "to-rtl" : "to-ltr";
  root.dataset.adminLocaleTransitionId = id;
}

export function clearAdminLocaleTransition(root: AdminLocaleTransitionRoot, id: string) {
  if (root.dataset.adminLocaleTransitionId !== id) return;
  delete root.dataset.adminLocaleTransition;
  delete root.dataset.adminLocaleTransitionId;
}

export function transitionAdminLocale(
  locale: AdminLocale,
  dependencies: Readonly<{
    documentElement: { dir: string; lang: string };
    refresh: () => void;
    secure: boolean;
    setCurrentLocale: (locale: AdminLocale) => void;
    writeCookie: (value: string) => void;
  }>
) {
  dependencies.setCurrentLocale(locale);
  dependencies.documentElement.lang = locale;
  dependencies.documentElement.dir = getAdminDirection(locale);
  dependencies.writeCookie(serializeAdminLocaleCookie(locale, { secure: dependencies.secure }));
  dependencies.refresh();
}

export function AdminI18nProvider({
  children,
  initialLocale
}: Readonly<{ children: ReactNode; initialLocale: AdminLocale }>) {
  const router = useRouter();
  const [locale, setCurrentLocale] = useState(initialLocale);
  const activeTransitionRef = useRef<Readonly<{ id: string; transition: ViewTransition }> | null>(
    null
  );
  const transitionSequenceRef = useRef(0);
  const translator = useMemo(() => createAdminTranslator(locale), [locale]);
  const setLocale = useCallback(
    (nextLocale: AdminLocale) => {
      if (nextLocale === locale) return;

      const root = document.documentElement;
      const commitLocale = () => {
        transitionAdminLocale(nextLocale, {
          documentElement: root,
          refresh: router.refresh,
          secure: window.location.protocol === "https:",
          setCurrentLocale,
          writeCookie: (value) => {
            document.cookie = value;
          }
        });
      };
      const shouldAnimate = shouldAnimateAdminLocaleChange({
        reducedMotion:
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        supportsViewTransitions: typeof document.startViewTransition === "function"
      });
      const activeTransition = activeTransitionRef.current;

      if (activeTransition) {
        activeTransition.transition.skipTransition();
        clearAdminLocaleTransition(root, activeTransition.id);
        activeTransitionRef.current = null;
      }

      if (!shouldAnimate) {
        commitLocale();
        return;
      }

      const transitionId = `admin-locale-${++transitionSequenceRef.current}`;
      prepareAdminLocaleTransition(root, { id: transitionId, locale: nextLocale });

      let transition: ViewTransition;
      try {
        transition = document.startViewTransition(() => {
          flushSync(commitLocale);
        });
      } catch {
        clearAdminLocaleTransition(root, transitionId);
        commitLocale();
        return;
      }

      activeTransitionRef.current = { id: transitionId, transition };
      void transition.finished
        .finally(() => {
          clearAdminLocaleTransition(root, transitionId);
          if (activeTransitionRef.current?.id === transitionId) {
            activeTransitionRef.current = null;
          }
        })
        .catch(() => undefined);
    },
    [locale, router]
  );
  const value = useMemo(() => ({ ...translator, setLocale }), [setLocale, translator]);

  return <AdminI18nContext.Provider value={value}>{children}</AdminI18nContext.Provider>;
}

export function useAdminI18n() {
  const context = useContext(AdminI18nContext);
  const stableContext = useStableAdminI18n(context ?? defaultAdminI18nContext);
  if (!context) throw new Error("useAdminI18n must be used within AdminI18nProvider.");
  return stableContext;
}

export function useOptionalAdminI18n() {
  return useStableAdminI18n(useContext(AdminI18nContext) ?? defaultAdminI18nContext);
}

function useStableAdminI18n(context: AdminI18nContextValue): AdminI18nContextValue {
  const currentRef = useRef(context);
  currentRef.current = context;

  return useMemo(
    () => ({
      get direction() {
        return currentRef.current.direction;
      },
      get locale() {
        return currentRef.current.locale;
      },
      date: (value, options) => currentRef.current.date(value, options),
      list: (values, options) => currentRef.current.list(values, options),
      number: (value, options) => currentRef.current.number(value, options),
      plural: (key, count, values) => currentRef.current.plural(key, count, values),
      setLocale: (locale) => currentRef.current.setLocale(locale),
      t: (key, values) => currentRef.current.t(key, values)
    }),
    []
  );
}
