"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { featureDetailTemplates } from "@taskedin/shared-types-validation";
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
import { EditorialCategoryField, EditorialTagFields } from "./editorial-taxonomy-fields";
import { FeatureCardFields } from "./feature-card-fields";

const initialFeatureDetails = featureDraft(undefined, []);

export function NewEditorialPage({ scope }: Readonly<{ scope: EditorialScope }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const router = useRouter();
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
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [metadataDirty, setMetadataDirty] = useState(false);
  const [featureDetails, setFeatureDetails] = useState(initialFeatureDetails);
  const [featureError, setFeatureError] = useState<string>();
  const navigation = useEditorNavigationGuard([
    {
      dirty:
        metadataDirty ||
        Boolean(categoryId) ||
        tagIds.length > 0 ||
        JSON.stringify(featureDetails) !== JSON.stringify(initialFeatureDetails),
      id: "new-editorial-page",
      label: t("pages.form.dirtySource")
    }
  ]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api.pageOptions(),
      api.pageBuilder.listTemplates(
        `?status=ACTIVE&kind=SYSTEM&purpose=${defaults.purpose}&page=1&pageSize=100`
      ),
      feature ? api.featureCategories() : api.blogCategories(),
      feature ? Promise.resolve([]) : api.blogTags(),
      api.siteSettings().catch(() => null)
    ])
      .then(([pages, templates, categories, tags, settings]) => {
        if (!active) return;
        const parents = pages.filter(
          (page) => page.purpose === defaults.parent && !page.parentId && page.status !== "ARCHIVED"
        );
        const templateKeys = feature
          ? featureDetailTemplates.map(({ key }) => key)
          : [defaults.template];
        const activeTemplates = templateKeys.flatMap((key) => {
          const template = templates.items.find(
            (candidate) => candidate.key === key && candidate.purpose === defaults.purpose
          );
          return template ? [template] : [];
        });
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
  }, [api, defaults, feature, i18n, t]);

  async function create(value: PageFormValue) {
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
          : { categoryId: categoryId || undefined, tagIds })
      })
      .catch((error: unknown) => {
        if (feature)
          setFeatureError(localizeAdminError(error, i18n, "content.features.errors.save"));
        throw error;
      });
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
          onDirtyChange={setMetadataDirty}
          onSubmit={create}
          submitLabel={t("pages.actions.createAndOpen")}
          failureOperation="create"
          renderBesideBasic={
            feature
              ? (value) => (
                  <details className="panel page-form-section" open>
                    <summary className="page-form-section__heading">
                      <div>
                        <h2>{t("content.features.details.title")}</h2>
                        <p>{t("content.features.details.description")}</p>
                      </div>
                      <ChevronDown aria-hidden size={19} />
                    </summary>
                    <div className="page-form-section__body">
                      {featureError ? <ErrorState message={featureError} /> : null}
                      <FeatureCardFields
                        categories={data.categories}
                        draft={featureDetails}
                        onChange={(patch) =>
                          setFeatureDetails((current) => ({ ...current, ...patch }))
                        }
                        titles={value}
                      />
                    </div>
                  </details>
                )
              : undefined
          }
          additionalFields={
            feature ? undefined : (
              <div className="panel">
                <EditorialCategoryField
                  categories={data.categories}
                  categoryId={categoryId}
                  onChange={setCategoryId}
                />
                <EditorialTagFields tags={data.tags} selected={tagIds} onChange={setTagIds} />
              </div>
            )
          }
        />
      )}
      {navigation.dialogProps && <UnsavedChangesDialog {...navigation.dialogProps} />}
    </div>
  );
}
