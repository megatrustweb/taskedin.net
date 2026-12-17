"use client";

import { ArrowLeft } from "lucide-react";
import { MediaUploadPanel } from "../../../../components/media/media-upload-panel";
import { ErrorState, LinkButton, PageHeading } from "../../../../components/ui";
import { useAuth } from "../../../../lib/auth-context";
import { hasPermission } from "../../../../lib/rbac";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";

// Direct visits to the upload form require media.write even if the library is readable.
export default function AddMediaPage() {
  const { staff } = useAuth();
  const { direction, t } = useAdminI18n();
  const canWrite = hasPermission(staff, "media.write");

  return (
    <div className="media-page">
      <PageHeading
        actions={
          <LinkButton href="/media" variant="secondary">
            <ArrowLeft
              aria-hidden="true"
              size={18}
              style={{ transform: direction === "rtl" ? "scaleX(-1)" : undefined }}
            />
            {t("media.actions.back")}
          </LinkButton>
        }
        description={t("media.upload.description")}
        title={t("media.upload.title")}
      />
      {canWrite ? <MediaUploadPanel /> : <ErrorState message={t("media.upload.forbidden")} />}
    </div>
  );
}
