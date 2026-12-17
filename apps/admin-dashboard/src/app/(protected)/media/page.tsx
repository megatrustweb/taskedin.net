"use client";

import { UploadCloud } from "lucide-react";
import { MediaBrowser } from "../../../components/media/media-browser";
import { LinkButton, PageHeading } from "../../../components/ui";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";

// Keep the library available to readers and show the upload action only to writers.
export default function MediaPage() {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  const canWrite = hasPermission(staff, "media.write");

  return (
    <div className="media-page">
      <PageHeading
        actions={
          canWrite ? (
            <LinkButton href="/media/new">
              <UploadCloud aria-hidden="true" size={18} />
              {t("media.actions.upload")}
            </LinkButton>
          ) : undefined
        }
        description={t("media.page.description")}
        title={t("media.page.title")}
      />
      <MediaBrowser />
    </div>
  );
}
