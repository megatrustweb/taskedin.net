"use client";

import { useEffect, useState } from "react";
import {
  cmsExternalLinkTypes,
  type CmsDestinationOptions
} from "../../components/cta/use-cms-destination-options";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { ExternalLink, FooterSection, NavigationItem } from "../../lib/types";

export function useStructureData() {
  const { api, staff } = useAuth();
  const canRead = hasPermission(staff, "navigation.read");
  const canReadPages = hasPermission(staff, "pages.read");
  const canReadLinks = hasPermission(staff, "external_links.read");
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<{
    navigation: NavigationItem[];
    footer: FooterSection[];
    links: ExternalLink[];
    options: CmsDestinationOptions;
  }>({
    navigation: [],
    footer: [],
    links: [],
    options: { pages: [], externalLinks: [] }
  });
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      api.navigationItems(),
      api.footerSections(),
      canReadPages ? api.pageOptions() : Promise.resolve([]),
      canReadLinks ? api.externalLinks() : Promise.resolve([])
    ])
      .then(([navigation, footer, pages, links]) => {
        if (!active) return;
        setData({
          navigation,
          footer,
          links,
          options: {
            pages,
            externalLinks: links.filter((link) =>
              cmsExternalLinkTypes.some((type) => type === link.type)
            ) as CmsDestinationOptions["externalLinks"]
          }
        });
      })
      .catch((reason: unknown) => {
        if (active) setError(reason);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, canReadLinks, canReadPages, revision]);
  return { ...data, isLoading, error, reload: () => setRevision((value) => value + 1), setData };
}
