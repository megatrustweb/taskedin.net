"use client";

import { usePublishedSiteUrl } from "../shell/site-context";
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { EditorErrorSummary } from "../../features/editor-safety/editor-error-summary";
import type {
  AdminEditorFailure,
  AdminEditorIssue
} from "../../features/editor-safety/editor-issues";
import { EditorTargetProvider } from "../../features/editor-safety/editor-target-registry";
import { sameEditorBaseline } from "../../features/editor-safety/editor-dirty-state";
import type { PagePurpose, TemplateSummary } from "../../features/page-builder/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { CmsPage } from "../../lib/types";
import { Button } from "../ui";
import { ApiClientError } from "../../lib/api-client";
import { PageBasicSection } from "./page-basic-section";
import { PageDataPanel } from "./page-data-panel";
import { PageMetadataSections } from "./page-metadata-sections";
import { usePageImages } from "./page-images";
import { PageSearchPreview } from "./page-search-preview";
import {
  emptyOpenGraph,
  emptySeo,
  restoreDerivedMetadata,
  type PageFormValue
} from "./page-form-values";
import {
  mapPageEditorFailure,
  validatePageForm,
  type PageFailureOperation
} from "./page-form-validation";
import { usePageIssueNavigation, type PageIssueRequest } from "./use-page-issue-navigation";

export type { PageFormValue, PageOpenGraphValue, PageSeoValue } from "./page-form-values";

export interface PageFormProps {
  draftRef?: Ref<PageFormValue>;
  sourceTemplate?: ReactNode;
  previewPurpose?: PagePurpose;
  additionalFields?: ReactNode;
  renderBesideBasic?: (value: PageFormValue) => ReactNode;
  lockParent?: boolean;
  initial?: Partial<PageFormValue>;
  templates: TemplateSummary[];
  pages: CmsPage[];
  canPublish?: boolean;
  onSubmit: (
    value: PageFormValue,
    metadataDirty: boolean,
    intent?: "draft" | "publish"
  ) => Promise<void | false>;
  onSubmittingChange?: (busy: boolean) => void;
  submitDisabled?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  submitLabel: string;
  formId?: string;
  showSubmitButton?: boolean;
  showStatus?: boolean;
  templateMode?: "select" | "readonly";
  pageId?: string;
  siteUrl?: string;
  defaultLanguage?: "ar" | "en";
  checkSlugAvailability?: (
    slug: string,
    language: "ar" | "en",
    excludeId?: string
  ) => Promise<{ available: boolean; slug: string }>;
  onErrorNotification?: (message: string) => void;
  failure?: AdminEditorFailure | null;
  issues?: readonly AdminEditorIssue[];
  failureOperation?: Exclude<PageFailureOperation, "publish">;
  issueRequest?: PageIssueRequest | null;
}

export function pageFormIsDirty(current: PageFormValue, baseline: PageFormValue) {
  return !sameEditorBaseline(current, baseline, { emptyStringAsUndefined: ["parentId"] });
}

export function PageForm(props: Readonly<PageFormProps>) {
  return (
    <EditorTargetProvider>
      <PageFormContent {...props} />
    </EditorTargetProvider>
  );
}

function PageFormContent({
  draftRef,
  sourceTemplate,
  previewPurpose,
  additionalFields,
  renderBesideBasic,
  lockParent = false,
  initial,
  templates,
  pages,
  onSubmit,
  onSubmittingChange,
  canPublish,
  submitDisabled = false,
  onDirtyChange,
  submitLabel,
  formId = "page-details-form",
  showSubmitButton = true,
  showStatus = true,
  templateMode = "select",
  pageId,
  siteUrl: configuredSite,
  defaultLanguage = "ar",
  checkSlugAvailability,
  onErrorNotification,
  failure: externalFailure = null,
  issues: externalIssues = [],
  failureOperation = "save",
  issueRequest: externalIssueRequest
}: Readonly<PageFormProps>) {
  const siteUrl = usePublishedSiteUrl(configuredSite);
  const i18n = useOptionalAdminI18n();
  const { t } = i18n;
  const [previewLanguage, setPreviewLanguage] = useState(i18n.locale);
  const [form, setForm] = useState<PageFormValue>({
    titleAr: initial?.titleAr ?? "",
    titleEn: initial?.titleEn ?? "",
    slugAr: initial?.slugAr ?? "",
    slugEn: initial?.slugEn ?? "",
    templateId: initial?.templateId ?? templates[0]?.id ?? "",
    parentId: initial?.parentId ?? "",
    status: initial?.status ?? "DRAFT",
    seo: { ...emptySeo, ...initial?.seo },
    openGraph: { ...emptyOpenGraph, ...initial?.openGraph },
    canonicalUrlAr: initial?.canonicalUrlAr ?? "",
    canonicalUrlEn: initial?.canonicalUrlEn ?? "",
    indexable: initial?.indexable ?? true
  });
  const { displayForm, selectedImage, selectImage } = usePageImages(form);
  useImperativeHandle(draftRef, () => displayForm, [displayForm]);
  const baselineRef = useRef(form);
  const submittingRef = useRef(false);
  const [failure, setFailure] = useState<AdminEditorFailure | null>(null);
  const [issueRequest, setIssueRequest] = useState<PageIssueRequest | null>(null);
  const issueTokenRef = useRef(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [slugErrors, setSlugErrors] = useState<{ ar?: string; en?: string }>({});
  const manual = useRef({
    slugAr: Boolean(initial?.slugAr),
    slugEn: Boolean(initial?.slugEn),
    canonicalAr: Boolean(initial?.canonicalUrlAr),
    canonicalEn: Boolean(initial?.canonicalUrlEn),
    ogTitleAr: Boolean(initial?.openGraph?.titleAr),
    ogTitleEn: Boolean(initial?.openGraph?.titleEn),
    ogDescriptionAr: Boolean(initial?.openGraph?.descriptionAr),
    ogDescriptionEn: Boolean(initial?.openGraph?.descriptionEn)
  });
  const visibleIssues = failure?.issues ?? externalFailure?.issues ?? externalIssues;
  useEffect(() => {
    if (!form.templateId && templates[0]) {
      setForm((value) => ({ ...value, templateId: templates[0].id }));
    }
  }, [form.templateId, templates]);

  useEffect(() => {
    onDirtyChange?.(pageFormIsDirty(form, baselineRef.current));
  }, [form, onDirtyChange]);

  usePageIssueNavigation(formId, externalIssueRequest ?? issueRequest);

  useEffect(() => {
    if (externalIssueRequest) setFailure(null);
  }, [externalIssueRequest]);

  useEffect(() => {
    if (!checkSlugAvailability) return;
    let active = true;
    const timeout = window.setTimeout(() => {
      const requests = (["ar", "en"] as const).map((language) => {
        const slug = language === "ar" ? form.slugAr : form.slugEn;
        if (!slug) return Promise.resolve([language, undefined] as const);
        return checkSlugAvailability(slug, language, pageId).then(
          (result) =>
            [
              language,
              result.available
                ? undefined
                : t(
                    language === "ar"
                      ? "pages.validation.slugArabicInUse"
                      : "pages.validation.slugEnglishInUse"
                  )
            ] as const
        );
      });
      void Promise.all(requests)
        .then((entries) => {
          if (active) setSlugErrors(Object.fromEntries(entries));
        })
        .catch(() => {
          // The submit-time check and API constraint remain authoritative if a background check fails.
        });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [checkSlugAvailability, form.slugAr, form.slugEn, pageId, t]);

  function change(update: (current: PageFormValue) => PageFormValue) {
    const saved = baselineRef.current;
    const overrides = { ...manual.current };
    setForm((current) => {
      const next = update(current);
      return pageId ? restoreDerivedMetadata(next, saved, overrides) : next;
    });
  }

  function showFailure(nextFailure: AdminEditorFailure) {
    setFailure(nextFailure);
    onErrorNotification?.(nextFailure.message);
    const first = nextFailure.issues[0];
    if (first) {
      issueTokenRef.current += 1;
      setIssueRequest({ issue: first, token: issueTokenRef.current });
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitDisabled || submittingRef.current) return;
    submittingRef.current = true;
    try {
      onSubmittingChange?.(true);
      setIsSubmitting(true);
      const metadataDirty = !pageId || pageFormIsDirty(form, baselineRef.current);
      const localIssues = metadataDirty ? validatePageForm(form, i18n) : [];
      if (localIssues.length) {
        showFailure({
          title: t(
            failureOperation === "create"
              ? "pages.create.failureTitle"
              : "pages.validation.saveTitle"
          ),
          message: t("pages.validation.review"),
          issues: localIssues
        });
        return;
      }
      if (metadataDirty && checkSlugAvailability) {
        const [arabic, english] = await Promise.all([
          checkSlugAvailability(form.slugAr, "ar", pageId),
          checkSlugAvailability(form.slugEn, "en", pageId)
        ]);
        const nextErrors = {
          ar: arabic.available ? undefined : t("pages.validation.slugArabicInUse"),
          en: english.available ? undefined : t("pages.validation.slugEnglishInUse")
        };
        setSlugErrors(nextErrors);
        if (!arabic.available || !english.available) {
          showFailure(
            mapPageEditorFailure(
              new ApiClientError("slug unavailable", 409, {
                code: "PAGE_SLUG_EXISTS",
                fields: { slugAr: !arabic.available, slugEn: !english.available }
              }),
              failureOperation,
              i18n
            )
          );
          return;
        }
      }
      const submitted = { ...form, parentId: form.parentId || undefined };
      const accepted = await onSubmit(
        { ...displayForm, parentId: submitted.parentId },
        metadataDirty,
        (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish"
          ? "publish"
          : "draft"
      );
      if (accepted === false) return;
      baselineRef.current = submitted;
      onDirtyChange?.(false);
      setFailure(null);
      setIssueRequest(null);
    } catch (submitError) {
      const nextFailure = mapPageEditorFailure(submitError, failureOperation, i18n);
      const hasArabicSlugIssue = nextFailure.issues.some((issue) => issue.fieldPath === "slugAr");
      const hasEnglishSlugIssue = nextFailure.issues.some((issue) => issue.fieldPath === "slugEn");
      if (hasArabicSlugIssue || hasEnglishSlugIssue) {
        setSlugErrors({
          ar: hasArabicSlugIssue ? t("pages.validation.slugArabicInUse") : undefined,
          en: hasEnglishSlugIssue ? t("pages.validation.slugEnglishInUse") : undefined
        });
      }
      showFailure(nextFailure);
    } finally {
      submittingRef.current = false;
      onSubmittingChange?.(false);
      setIsSubmitting(false);
    }
  }

  const beside = renderBesideBasic?.(form);
  const metadata = {
    change,
    onSelectPageImage: selectImage,
    initiallyOpen: !pageId,
    onPreviewLanguageChange: previewPurpose ? setPreviewLanguage : undefined,
    form: displayForm,
    formId,
    issues: visibleIssues,
    manual
  };
  const social = beside && <PageMetadataSections {...metadata} section="social" />;
  const panels = (
    <>
      <div className="page-form-section-pair">
        <PageBasicSection
          change={change}
          defaultLanguage={defaultLanguage}
          form={form}
          formId={formId}
          issues={visibleIssues}
          manual={manual}
          lockParent={lockParent}
          pages={pages}
          showStatus={showStatus}
          siteUrl={siteUrl}
          slugErrors={slugErrors}
          sourceTemplate={sourceTemplate}
          onPreviewLanguageChange={previewPurpose ? setPreviewLanguage : undefined}
          templateMode={templateMode}
          templates={templates}
        />
      </div>

      <PageMetadataSections {...metadata} section={beside ? "search" : "all"} />
    </>
  );

  const inert = isSubmitting && Boolean(onSubmittingChange);
  const onSubmitForm = (event: React.FormEvent<HTMLFormElement>) => void submit(event);
  const pageForm = (
    <form className="page-details-form" id={formId} inert={inert} onSubmit={onSubmitForm}>
      {(failure ?? externalFailure) ? (
        <EditorErrorSummary
          failure={(failure ?? externalFailure)!}
          onIssue={(issue: AdminEditorIssue) => {
            issueTokenRef.current += 1;
            setIssueRequest({ issue, token: issueTokenRef.current });
          }}
        />
      ) : null}

      {pageId ? (
        panels
      ) : (
        <PageDataPanel beside={beside} below={social}>
          {panels}
        </PageDataPanel>
      )}

      {additionalFields}
      {showSubmitButton ? (
        <div className="page-form-actions">
          {canPublish !== undefined ? (
            <>
              <Button variant="secondary" disabled={isSubmitting} type="submit" value="draft">
                {t("pageBuilder.actions.draft")}
              </Button>
              {canPublish && (
                <Button disabled={isSubmitting} type="submit" value="publish">
                  {t("pageBuilder.actions.publishChanges")}
                </Button>
              )}
            </>
          ) : (
            <Button disabled={isSubmitting} type="submit">
              {isSubmitting ? t("pages.form.saving") : submitLabel}
            </Button>
          )}
        </div>
      ) : null}
    </form>
  );

  if (!pageId) return pageForm;
  const data = (
    <PageDataPanel
      beside={beside}
      below={
        <form inert={inert} onSubmit={onSubmitForm}>
          {social}
        </form>
      }
    >
      {pageForm}
    </PageDataPanel>
  );
  return previewPurpose ? (
    <PageSearchPreview
      defaultLanguage={defaultLanguage}
      image={selectedImage}
      form={displayForm}
      language={previewLanguage}
      onLanguageChange={setPreviewLanguage}
      pages={pages}
      purpose={previewPurpose}
      siteUrl={siteUrl}
    >
      {data}
    </PageSearchPreview>
  ) : (
    data
  );
}
