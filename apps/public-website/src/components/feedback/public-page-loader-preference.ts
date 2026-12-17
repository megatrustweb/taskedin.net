"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode
} from "react";

import type { PublicSiteSettings } from "../../lib/types";

type PublicPageLoaderPreferenceEvent = Readonly<{
  siteSettings?: PublicSiteSettings | null;
  type: "synchronize";
}>;

type PublicPageLoaderPreferenceContextValue = Readonly<{
  enabled: boolean;
  synchronize: (siteSettings?: PublicSiteSettings | null) => void;
}>;

const PublicPageLoaderPreferenceContext = createContext<PublicPageLoaderPreferenceContextValue>({
  enabled: true,
  synchronize: () => undefined
});

export function resolvePublicPageLoaderEnabled(siteSettings?: PublicSiteSettings | null): boolean {
  return siteSettings?.publicPageLoaderEnabled ?? true;
}

export function publicPageLoaderPreferenceReducer(
  _state: boolean,
  event: PublicPageLoaderPreferenceEvent
): boolean {
  return resolvePublicPageLoaderEnabled(event.siteSettings);
}

export function PublicPageLoaderPreferenceProvider({
  children
}: Readonly<{ children: ReactNode }>) {
  const [enabled, dispatch] = useReducer(publicPageLoaderPreferenceReducer, true);
  const synchronize = useCallback((siteSettings?: PublicSiteSettings | null) => {
    dispatch({ siteSettings, type: "synchronize" });
  }, []);
  const value = useMemo(() => ({ enabled, synchronize }), [enabled, synchronize]);

  return createElement(PublicPageLoaderPreferenceContext.Provider, { value }, children);
}

export function PublicPageLoaderPreferenceSync({
  siteSettings
}: Readonly<{ siteSettings?: PublicSiteSettings | null }>) {
  const { synchronize } = useContext(PublicPageLoaderPreferenceContext);
  const enabled = resolvePublicPageLoaderEnabled(siteSettings);
  useEffect(() => {
    synchronize({ publicPageLoaderEnabled: enabled });
  }, [enabled, synchronize]);
  // The server response can suppress the initial overlay before hydration
  // synchronizes the persistent layout, without another settings request.
  return enabled ? null : createElement("span", { hidden: true, "data-loader-disabled": true });
}

export function usePublicPageLoaderEnabled(): boolean {
  return useContext(PublicPageLoaderPreferenceContext).enabled;
}
