"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Blocks } from "lucide-react";
import { blogPostForm, publicationError } from "../../../components/admin/blog-post-form";
import { EditorPanel } from "../../../components/editor-panel";
import { hasPermission } from "../../../lib/rbac";
import { useSnackbar } from "../../../components/snackbar-provider";
import { BlogSettingsPanels } from "./blog-page-settings";
import { blogListingPayload } from "./private-preview";
import { loadAvailableTemplates, editorialTemplateOptions } from "./page-state";
import {
  featureCardPayload,
  featureDraft,
  featureValidationKey
} from "../../../components/admin/feature-pages";
import { PageForm, type PageFormValue } from "../../../components/pages/page-form";
import { AdminContentSkeleton } from "../../../components/shell/admin-content-skeleton";
import { ErrorState, LinkButton, PageHeading } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import type { BlogTag, CmsPage, FeatureCategory, BlogCategory } from "../../../lib/types";
import { UnsavedChangesDialog } from "../../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../../editor-safety/use-editor-navigation-guard";
import type { TemplateSummary } from "../types";
import { pageCreatePayload } from "./page-editor-adapter";
import {
  editorialDefaults,
  pageEditorHref,
  scopePaths,
  type EditorialScope
} from "./editorial-paths";
import { FeatureCardFields } from "./feature-card-fields";

const initialBlogListing = blogPostForm();
const initialFeatureDetails = featureDraft(undefined, []);

export function NewEditorialPage({ scope }: Readonly<{ scope: EditorialScope }>) {
  const { api, staff } = useAuth();
  const canApplyTemplates =
    hasPermission(staff, "page_builder.write") && hasPermission(staff, "templates.read");
  const i18n = useAdminI18n();
  const { t } = i18n;
  const router = useRouter();
  const { notify } = useSnackbar();
  const feature = scope === "features";
  const defaults = editorialDefaults[scope];
  const [data, setData] = useState<{
    parent: CmsPage;
    templates: TemplateSummary[];
    categories: Array<FeatureCategory | BlogCategory>;
    tags: BlogTag[];
    defaultLanguage: "ar" | "en";
    siteUrl?: string;
  }>();
  const [error, setError] = useState<string>();
  const [listing, setListing] = useState(initialBlogListing);
  const [metadataDirty, setMetadataDirty] = useState(false);
  const [featureDetails, setFeatureDetails] = useState(initialFeatureDetails);
  const [featureError, setFeatureError] = useState<string>();
  const navigation = useEditorNavigationGuard([
    {
      dirty:
        metadataDirty ||
        JSON.stringify(listing) !== JSON.stringify(initialBlogListing) ||
        JSON.stringify(featureDetails) !== JSON.stringify(initialFeatureDetails),
      id: "new-editorial-page",
      label: t("pages.form.dirtySource")
    }
  ]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api.pageOptions(),
      feature && canApplyTemplates
        ? loadAvailableTemplates(api.pageBuilder)
        : api.pageBuilder
            .listTemplates(
              `?status=ACTIVE&kind=SYSTEM&purpose=${defaults.purpose}&page=1&pageSize=100`
            )
            .then(({ items }) => items),
      feature ? api.featureCategories() : api.blogCategories(),
      feature ? Promise.resolve([]) : api.blogTags(),
      api.siteSettings().catch(() => null)
    ])
      .then(([pages, templates, categories, tags, settings]) => {
        if (!active) return;
        const parents = pages.filter(
          (page) => page.purpose === defaults.parent && !page.parentId && page.status !== "ARCHIVED"
        );
        const activeTemplates = editorialTemplateOptions(templates, scope, canApplyTemplates);
        if (parents.length !== 1 || activeTemplates.length === 0) {
          setError(t("content.editorial.defaultsUnavailable"));
          return;
        }
        setData({
          parent: parents[0]!,
          templates: activeTemplates,
          categories,
          tags,
          defaultLanguage: settings?.defaultLanguage === "EN" ? "en" : "ar",
          siteUrl: settings?.siteUrl ?? undefined
        });
      })
      .catch((loadError: unknown) => {
        if (active) setError(localizeAdminError(loadError, i18n, "pages.errors.loadForm"));
      });
    return () => {
      active = false;
    };
  }, [api, canApplyTemplates, defaults, feature, i18n, scope, t]);

  async function create(
    value: PageFormValue,
    _dirty: boolean,
    intent?: "draft" | "publish"
  ): Promise<void | false> {
    const dateError = publicationError(feature ? null : listing);
    if (dateError) {
      notify({ title: t(dateError), tone: "error" });
      return false;
    }
    const metadata: Partial<ReturnType<typeof pageCreatePayload>> = pageCreatePayload(value);
    delete metadata.templateId;
    const { categoryId: featureCategoryId, ...details } = featureCardPayload(featureDetails);
    if (feature) {
      const issue = featureValidationKey(featureDetails, value);
      if (issue) {
        const message = t(issue);
        setFeatureError(message);
        throw new Error(message);
      }
      setFeatureError(undefined);
    }
    const page = await api
      .createEditorialPage(scope, {
        ...metadata,
        ...(feature
          ? { categoryId: featureCategoryId, details, templateId: value.templateId }
          : blogListingPayload(listing))
      })
      .catch((error: unknown) => {
        if (feature)
          setFeatureError(localizeAdminError(error, i18n, "content.features.errors.save"));
        throw error;
      });
    if (intent === "publish") {
      try {
        await api.publishPage(page.id);
      } catch {
        notify({ title: t("pageBuilder.page.draftFallback"), tone: "error" });
      }
    }
    const href = pageEditorHref(page);
    navigation.permitNextNavigation();
    navigation.requestNavigation(() => router.replace(href), href);
  }

  if (!data && !error) return <AdminContentSkeleton variant="page-form" />;

  return (
    <div className="page-authoring-page">
      <PageHeading
        title={t(feature ? "shell.navigation.addFeaturePage" : "shell.navigation.addBlogPost")}
        actions={
          <LinkButton href={scopePaths[scope]} variant="secondary">
            {t("pages.actions.back")}
          </LinkButton>
        }
      />
      {error ? <ErrorState message={error} /> : null}
      {data && (
        <PageForm
          initial={{ parentId: data.parent.id, templateId: data.templates[0]?.id }}
          pages={[data.parent]}
          templates={data.templates}
          templateMode={feature ? "select" : "readonly"}
          lockParent
          defaultLanguage={data.defaultLanguage}
          siteUrl={data.siteUrl}
          showStatus={false}
          canPublish={
            hasPermission(staff, "pages.publish") &&
            hasPermission(staff, feature ? "features.publish" : "blog.publish")
          }
          onDirtyChange={setMetadataDirty}
          onSubmit={create}
          submitLabel={t("pages.actions.createAndOpen")}
          failureOperation="create"
          renderBesideBasic={
            feature
              ? (value) => (
                  <EditorPanel
                    icon={Blocks}
                    title={t("content.features.details.title")}
                    description={t("content.features.details.description")}
                  >
                    {featureError ? <ErrorState message={featureError} /> : null}
                    <FeatureCardFields
                      categories={data.categories}
                      draft={featureDetails}
                      onChange={(patch) =>
                        setFeatureDetails((current) => ({ ...current, ...patch }))
                      }
                      titles={value}
                    />
                  </EditorPanel>
                )
              : undefined
          }
          additionalFields={
            feature ? undefined : (
              <BlogSettingsPanels
                categories={data.categories}
                tags={data.tags}
                form={listing}
                onChange={setListing}
              />
            )
          }
        />
      )}
      {navigation.dialogProps && <UnsavedChangesDialog {...navigation.dialogProps} />}
    </div>
  );
}
