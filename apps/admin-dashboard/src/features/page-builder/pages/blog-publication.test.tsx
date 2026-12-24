import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  blogPostForm,
  blogPostPayload,
  publicationError
} from "../../../components/admin/blog-post-form";
import { BlogPublicationField } from "../../../components/admin/blog-publication-field";
import { mapPageEditorFailure } from "../../../components/pages/page-form-validation";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { createAdminTranslator } from "../../../i18n/translator";
import { ApiClientError } from "../../../lib/api-client";
import type { BlogPost, CmsPage } from "../../../lib/types";
import { pageFormInitial } from "./page-editor-adapter";
import { pageSaveInput } from "./page-save-input";
import { blogListingForm, blogListingPayload, privatePreviewInput } from "./private-preview";

const original = new Date(2021, 11, 4, 10, 45, 37, 123).toISOString();
const post: BlogPost = {
  id: "article",
  titleAr: "مثال",
  titleEn: "Example",
  slugAr: "مثال",
  slugEn: "example",
  publishedAt: original,
  updatedAt: original,
  status: "PUBLISHED",
  indexable: true,
  isFeatured: false,
  featuredOrder: 0
};
const page: CmsPage = {
  ...post,
  id: "article-page",
  purpose: "BLOG_POST",
  sourceTemplateId: "blog",
  createdAt: original,
  version: 7,
  ordering: 0
};
const localDate = "2021-06-01T08:24";
const instant = new Date(2021, 5, 1, 8, 24).toISOString();

describe("Blog publication date and time", () => {
  it("leaves new dates automatic and omits untouched dates when editing", () => {
    expect(blogListingPayload(blogPostForm())).not.toHaveProperty("publishedAt");
    const form = blogPostForm({ ...post, scheduledAt: "2100-06-04T14:30:00Z" });
    expect(form.publishedAt).toBe("2021-12-04T10:45");
    form.authorNameEn = "Example author";
    for (const payload of [blogPostPayload(form), blogListingPayload(form)]) {
      expect(payload).not.toHaveProperty("publishedAt");
      expect(payload).not.toHaveProperty("scheduledAt");
      expect(payload).not.toHaveProperty("originalPublishedAt");
    }
  });

  it("uses the chosen local minute on creation, preview, draft save and later publication", () => {
    const form = { ...blogPostForm(), publishedAt: localDate };
    expect(blogListingPayload(form).publishedAt).toBe(instant);
    expect(blogPostPayload(form).publishedAt).toBe(instant);
    const value = pageFormInitial(page);
    const handle = { language: "ar", pending: [], acknowledge: vi.fn() } as const;
    const edited = { ...blogPostForm(post), publishedAt: localDate };
    expect(privatePreviewInput(value, 7, handle, edited).blog?.publishedAt).toBe(instant);
    const options = { value, page, handle, saveMetadata: false };
    const draft = pageSaveInput({
      ...options,
      copy: { version: 0 },
      blog: edited,
      intent: "draft"
    });
    expect(draft.blog?.publishedAt).toBe(instant);
    const copy = { version: 1, payload: { ownerVersion: 7, blog: draft.blog } };
    const reopened = blogListingForm(post, draft.blog);
    expect(reopened.publishedAt).toBe(localDate);
    expect(reopened.originalPublishedAt).toBe(original);
    const published = pageSaveInput({ ...options, copy, blog: reopened, intent: "publish" });
    expect(published.blog?.publishedAt).toBe(instant);
    reopened.publishedAt = blogPostForm(post).publishedAt;
    expect(
      pageSaveInput({ ...options, copy, blog: reopened, intent: "draft" }).blog
    ).not.toHaveProperty("publishedAt");
  });

  it.each(["", "2021-02-30T12:43", "not-a-date", "2999-01-01T00:01"])(
    "rejects invalid, missing or future replacements (%s) before submission",
    (publishedAt) => {
      const form = { ...blogPostForm(post), publishedAt };
      expect(publicationError(form)).toBe("content.blog.validation.pastPublication");
      expect(() => blogListingPayload(form)).toThrow();
      expect(() => blogPostPayload(form)).toThrow();
    }
  );

  it("requires an instant strictly earlier than the current time", () => {
    const form = { ...blogPostForm(), publishedAt: localDate };
    expect(publicationError(form, Date.parse(instant))).toBeTruthy();
    expect(publicationError(form, Date.parse(instant) + 1)).toBeNull();
  });

  it.each(["ar", "en"] as const)(
    "labels the native field and localizes server validation in %s",
    (locale) => {
      const translator = createAdminTranslator(locale);
      const form = { ...blogPostForm(post), publishedAt: "2999-02-04T12:12" };
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <BlogPublicationField form={form} formId="page-details-form" onChange={vi.fn()} />
        </AdminI18nTestProvider>
      );
      expect(markup).toContain(translator.t("content.blog.fields.publishedAt"));
      expect(markup).toContain(Intl.DateTimeFormat().resolvedOptions().timeZone);
      expect(markup).toContain('type="datetime-local"');
      expect(markup).toContain('form="page-details-form"');
      expect(markup).toContain('aria-invalid="true"');
      expect(markup).toMatch(/max="\d{4}-\d\d-\d\dT\d\d:\d\d"/);
      expect(markup).not.toContain("scheduledAt");
      for (const path of ["publishedAt", "blog.publishedAt"]) {
        const error = new ApiClientError("invalid", 400, {
          issues: [{ path, code: "PAST_TIMESTAMP_REQUIRED" }]
        });
        const issue = mapPageEditorFailure(error, "save", translator).issues[0]!;
        expect(issue.message).toBe(translator.t("content.blog.validation.pastPublication"));
        expect(markup).toContain(issue.message);
        expect(markup).toContain(`id="${issue.fieldId}"`);
      }
    }
  );
});
