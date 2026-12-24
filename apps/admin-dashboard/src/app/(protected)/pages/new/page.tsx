"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../../../lib/auth-context";
import type { TemplateSummary } from "../../../../features/page-builder/types";
import type { CmsPage } from "../../../../lib/types";
import { PageForm, type PageFormValue } from "../../../../components/pages/page-form";
import { AdminContentSkeleton } from "../../../../components/shell/admin-content-skeleton";
import { ErrorState, LinkButton, PageHeading } from "../../../../components/ui";
import { useSnackbar } from "../../../../components/snackbar-provider";
import { localizeAdminError } from "../../../../i18n/admin-errors";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import { useEditorNavigationGuard } from "../../../../features/editor-safety/use-editor-navigation-guard";
import { UnsavedChangesDialog } from "../../../../features/editor-safety/unsaved-changes-dialog";
import { pageCreatePayload } from "../../../../features/page-builder/pages/page-editor-adapter";

// Create a page from an optional parent and an active template, then open its editor.
export default function NewPagePage() {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { notify } = useSnackbar();
  const router = useRouter();
  const [parentId, setParentId] = useState<string | undefined>();
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [defaultLanguage, setDefaultLanguage] = useState<"ar" | "en">("ar");
  const [isDirty, setIsDirty] = useState(false);
  const navigationGuard = useEditorNavigationGuard([
    { dirty: isDirty, id: "metadata", label: t("pages.form.dirtySource") }
  ]);
  const checkSlugAvailability = useCallback(
    (slug: string, language: "ar" | "en", excludeId?: string) =>
      api.pageSlugAvailability(slug, language, excludeId),
    [api]
  );

  useEffect(() => {
    setParentId(new URLSearchParams(window.location.search).get("parentId") ?? undefined);
    async function load() {
      const [pageData, templateData, siteSettings] = await Promise.all([
        api.pageOptions(),
        api.pageBuilder.listTemplates("?status=ACTIVE&page=1&pageSize=100"),
        api.siteSettings().catch(() => null)
      ]);
      setPages(pageData);
      // Feature and blog templates belong to flows that also capture collection metadata.
      setTemplates(
        templateData.items.filter(
          (template) => template.purpose !== "FEATURE_DETAIL" && template.purpose !== "BLOG_POST"
        )
      );
      if (siteSettings?.defaultLanguage) {
        setDefaultLanguage(siteSettings.defaultLanguage.toLowerCase() as "ar" | "en");
      }
      setIsLoading(false);
    }
    void load().catch((loadError: unknown) => {
      setError(localizeAdminError(loadError, i18n, "pages.errors.loadForm"));
      setIsLoading(false);
    });
  }, [api, i18n]);

  async function createPage(value: PageFormValue, _dirty: boolean, intent?: "draft" | "publish") {
    const created = await api.createPage(pageCreatePayload(value));
    if (intent === "publish") {
      try {
        await api.publishPage(created.id);
      } catch {
        notify({ title: t("pageBuilder.page.draftFallback"), tone: "error" });
      }
    }
    const destination = `/pages/${created.id}`;
    // Bypass the unsaved changes prompt only after the API returns a page ID.
    navigationGuard.permitNextNavigation();
    navigationGuard.requestNavigation(() => router.replace(destination), destination);
  }

  if (isLoading) return <AdminContentSkeleton variant="page-form" />;

  return (
    <div className="page-authoring-page">
      <PageHeading
        title={t("pages.create.title")}
        description={t("pages.create.description")}
        actions={
          <LinkButton href="/pages" variant="secondary">
            <ArrowLeft aria-hidden="true" className="directional-icon" size={18} />
            {t("pages.actions.back")}
          </LinkButton>
        }
      />
      {error ? <ErrorState message={error} /> : null}
      <PageForm
        checkSlugAvailability={checkSlugAvailability}
        initial={{ parentId }}
        failureOperation="create"
        onDirtyChange={setIsDirty}
        onSubmit={createPage}
        onErrorNotification={(message) =>
          notify({ title: t("pages.create.failureTitle"), message, tone: "error" })
        }
        pages={pages}
        defaultLanguage={defaultLanguage}
        showStatus={false}
        canPublish={!!staff?.permissions.includes("pages.publish")}
        submitLabel={t("pages.actions.createAndOpen")}
        templateMode="select"
        templates={templates}
      />
      {navigationGuard.dialogProps ? (
        <UnsavedChangesDialog {...navigationGuard.dialogProps} />
      ) : null}
    </div>
  );
}
