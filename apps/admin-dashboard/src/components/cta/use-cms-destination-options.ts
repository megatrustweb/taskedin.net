"use client";

import { useEffect, useState } from "react";

import type { PagePurpose } from "../../features/page-builder/types";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminApiClient } from "../../lib/api-client";
import type { LinkStatus, PageStatus } from "../../lib/types";

export const cmsExternalLinkTypes = [
  "FREE_TRIAL",
  "SUBSCRIPTION",
  "APP_SUPPORT_FORM",
  "GOOGLE_PLAY",
  "APP_STORE",
  "OUR_PLATFORMS",
  "SOCIAL",
  "OTHER"
] as const;

export type CmsExternalLinkType = (typeof cmsExternalLinkTypes)[number];

export function isCmsExternalLinkType(value: string): value is CmsExternalLinkType {
  return cmsExternalLinkTypes.some((type) => type === value);
}

export type CmsPageDestinationOption = {
  id: string;
  status: PageStatus;
  purpose: PagePurpose;
  titleAr: string;
  titleEn: string;
};

export type CmsExternalLinkDestinationOption = {
  id: string;
  key: string;
  url?: string | null;
  labelAr?: string | null;
  labelEn?: string | null;
  status: LinkStatus;
  type: CmsExternalLinkType;
};

export type CmsDestinationOptions = {
  externalLinks: CmsExternalLinkDestinationOption[];
  pages: CmsPageDestinationOption[];
};

type CmsDestinationOptionsState = {
  data: CmsDestinationOptions | null;
  error: string | null;
  isLoading: boolean;
};

const optionsPromiseCache = new WeakMap<AdminApiClient, Promise<CmsDestinationOptions>>();
type OptionListener = (options: CmsDestinationOptions) => void;
const listeners = new WeakMap<AdminApiClient, Set<OptionListener>>();

// A link created inside a section is also available in other open action editors.
export function registerCreatedLink(api: AdminApiClient, link: CmsExternalLinkDestinationOption) {
  const existing = optionsPromiseCache.get(api);
  if (!existing) return;
  const next = existing.then((options) => ({
    ...options,
    externalLinks: [...options.externalLinks.filter((item) => item.key !== link.key), link]
  }));
  optionsPromiseCache.set(api, next);
  void next.then(
    (options) => listeners.get(api)?.forEach((notify) => notify(options)),
    () => {
      if (optionsPromiseCache.get(api) === next) optionsPromiseCache.delete(api);
    }
  );
}

export function loadCmsDestinationOptions(api: AdminApiClient): Promise<CmsDestinationOptions> {
  const cached = optionsPromiseCache.get(api);
  if (cached) return cached;

  const promise = Promise.all([api.pageOptions(), api.externalLinks()]).then(
    ([pages, externalLinks]) => ({
      externalLinks: externalLinks.flatMap((link) => {
        if (link.status === "ARCHIVED" || !isCmsExternalLinkType(link.type)) return [];
        return [
          {
            id: link.id,
            key: link.key,
            url: link.url,
            labelAr: link.labelAr,
            labelEn: link.labelEn,
            status: link.status,
            type: link.type
          }
        ];
      }),
      pages: pages.map((page) => ({
        id: page.id,
        status: page.status,
        purpose: page.purpose,
        titleAr: page.titleAr,
        titleEn: page.titleEn
      }))
    })
  );
  optionsPromiseCache.set(api, promise);
  void promise.catch(() => {
    if (optionsPromiseCache.get(api) === promise) optionsPromiseCache.delete(api);
  });
  return promise;
}

export function useCmsDestinationOptions(api: AdminApiClient): CmsDestinationOptionsState {
  const i18n = useOptionalAdminI18n();
  const [state, setState] = useState<CmsDestinationOptionsState>({
    data: null,
    error: null,
    isLoading: true
  });

  useEffect(() => {
    let active = true;
    const subscribers = listeners.get(api) ?? new Set<OptionListener>();
    listeners.set(api, subscribers);
    const receive = (data: CmsDestinationOptions) => {
      if (active) setState({ data, error: null, isLoading: false });
    };
    subscribers.add(receive);
    void loadCmsDestinationOptions(api)
      .then(receive)
      .catch((error: unknown) => {
        if (!active) return;
        setState({
          data: null,
          error: localizeAdminError(error, i18n, "common.errors.loadFailed"),
          isLoading: false
        });
      });
    return () => {
      active = false;
      subscribers.delete(receive);
    };
  }, [api, i18n]);

  return state;
}
