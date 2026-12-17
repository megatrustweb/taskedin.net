import { useEffect, useState } from "react";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { CmsPage } from "../../../lib/types";

import { useTrustedPreviewOrigin } from "../composition-editor/preview-origin";

export function useBlockLibraryResources() {
  const { api, staff } = useAuth();
  const canReadPages = hasPermission(staff, "pages.read");
  const canReadFeatures = hasPermission(staff, "features.read");
  const canReadBlogs = hasPermission(staff, "blog.read");
  const [pageOptions, setPageOptions] = useState<CmsPage[]>([]);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";

  useEffect(() => {
    if (!canReadPages) return;
    let active = true;
    void api
      .pageOptions()
      .then((items) => {
        if (!active) return;
        setPageOptions(
          items.filter(
            ({ purpose }) =>
              (purpose !== "FEATURE_DETAIL" || canReadFeatures) &&
              (purpose !== "BLOG_POST" || canReadBlogs)
          )
        );
      })
      .catch(() => {
        if (active) setPageOptions([]);
      });
    return () => {
      active = false;
    };
  }, [api, canReadPages, canReadFeatures, canReadBlogs]);

  return { previewBaseUrl, pageOptions, canReadPages };
}
