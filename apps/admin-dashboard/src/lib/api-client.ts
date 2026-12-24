import {
  appDownloadMetricsResponseSchema,
  normalizeAuthenticatedStaff,
  normalizeLoginResponse
} from "@taskedin/shared-types-validation";
import { createPageBuilderApi, type PageBuilderApi } from "../features/page-builder/api";
import { createPopupsApi, type PopupsApi } from "../features/popups/api";
import { createPopupLeadsApi, type PopupLeadsApi } from "../features/popup-leads/api";
import { createAdministrationApi, type AdministrationApi } from "../features/administration/api";
import { createRolesApi, type RolesApi } from "../features/administration/roles/api";
import { createAuditApi, type AuditApi } from "../features/administration/audit/api";
import { createProfileApi, type ProfileApi } from "../features/profile/api";
import { createOdooApi } from "../features/odoo/api";
import { readLoginAttemptsRemaining, readLoginRetryAfterSeconds } from "./login-feedback";
import { serializeBrandingUpdate } from "./branding-update";
import type {
  ApiErrorBody,
  AppDownloadMetrics,
  AuthenticatedStaff,
  BlogCategory,
  BlogPost,
  BlogTag,
  BrandingSettings,
  BrandingSnapshot,
  BrandingUpdate,
  CmsPage,
  CmsTemplateLineage,
  CmsPagePreview,
  DashboardOverview,
  DashboardRange,
  ExternalLink,
  FAQItem,
  FeatureCategory,
  FeatureMetadata,
  FooterSection,
  FormSubmission,
  LoginResponse,
  MediaFile,
  MediaFolder,
  MediaFoldersResponse,
  MediaUsage,
  NavigationItem,
  OnboardingCategory,
  OnboardingVideo,
  PaginatedResponse,
  PricingComparisonRow,
  PricingModule,
  PricingModuleUsage,
  PricingPlan,
  RequestType,
  SiteSettings
} from "./types";

export class ApiClientError extends Error {
  readonly attemptsRemaining?: number;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
    retryAfterHeader?: string | null
  ) {
    super(message);
    this.name = "ApiClientError";
    this.attemptsRemaining = readLoginAttemptsRemaining(body) ?? undefined;
    this.retryAfterSeconds =
      readLoginRetryAfterSeconds(body) ?? readRetryAfterHeader(retryAfterHeader) ?? undefined;
  }
}

function readRetryAfterHeader(value?: string | null): number | null {
  if (!value || !/^\d+$/u.test(value)) return null;
  return readLoginRetryAfterSeconds({ retryAfterSeconds: Number(value) });
}

export type TokenReader = () => string | null;
export type UnauthorizedHandler = (generation: number) => void;

export function getApiBaseUrl() {
  // Staff cookies must remain on the current Admin origin.
  return "/api/v1";
}

function normalizeError(status: number, body: unknown): string {
  if (isApiErrorBody(body)) {
    if (Array.isArray(body.message)) {
      return body.message.join(", ");
    }
    return body.message ?? body.error ?? `Request failed with status ${status}`;
  }
  return `Request failed with status ${status}`;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === "object" && value !== null;
}

function isRecoverableCredentialError(path: string, body: unknown) {
  return (
    path === "/auth/change-password" &&
    isApiErrorBody(body) &&
    "code" in body &&
    body.code === "CURRENT_PASSWORD_INVALID"
  );
}

export class AdminApiClient {
  readonly administration: AdministrationApi;
  readonly rolesAdministration: RolesApi;
  readonly auditAdministration: AuditApi;
  readonly profile: ProfileApi;
  readonly pageBuilder: PageBuilderApi;
  readonly popups: PopupsApi;
  readonly popupLeads: PopupLeadsApi;
  readonly odoo: ReturnType<typeof createOdooApi>;

  constructor(
    private readonly baseUrl = getApiBaseUrl(),
    private readonly readToken: TokenReader = () => null,
    private readonly onUnauthorized: UnauthorizedHandler = () => undefined,
    private readonly readAuthGeneration: () => number = () => 0
  ) {
    this.administration = createAdministrationApi(this);
    this.rolesAdministration = createRolesApi(this);
    this.auditAdministration = createAuditApi(this);
    this.profile = createProfileApi(this);
    this.pageBuilder = createPageBuilderApi(this);
    this.popups = createPopupsApi(this);
    this.popupLeads = createPopupLeadsApi(this);
    this.odoo = createOdooApi(this);
  }

  async request<T>(
    path: string,
    init: RequestInit = {},
    format: "json" | "csv" = "json"
  ): Promise<T> {
    const authGeneration = this.readAuthGeneration();
    const token = this.readToken();
    const headers = new Headers(init.headers);
    headers.set("Accept", format === "csv" ? "text/csv, application/json" : "application/json");
    const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
    if (init.body && !headers.has("Content-Type") && !isFormData) {
      headers.set("Content-Type", "application/json");
    }
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: init.credentials ?? "include",
      headers
    });
    const text = await response.text();
    if (response.ok && format === "csv") {
      if (authGeneration !== this.readAuthGeneration()) {
        throw new ApiClientError("Export session changed", 401);
      }
      if (!text || !/^text\/csv(?:;|$)/i.test(response.headers.get("content-type") ?? "")) {
        throw new ApiClientError("Unexpected export format", response.status);
      }
      return text as T;
    }
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      // Preserve the HTTP status when a gateway returns HTML instead of an API error.
      if (response.ok) throw new ApiClientError("Unexpected response format", response.status);
    }

    if (!response.ok) {
      if (
        response.status === 401 &&
        path !== "/auth/session" &&
        path !== "/auth/logout" &&
        path !== "/auth/login" &&
        path !== "/auth/forgot-password" &&
        path !== "/auth/reset-password" &&
        !isRecoverableCredentialError(path, body)
      ) {
        this.onUnauthorized(authGeneration);
      }
      throw new ApiClientError(
        normalizeError(response.status, body),
        response.status,
        body,
        response.headers.get("Retry-After")
      );
    }

    return body as T;
  }

  get<T>(path: string) {
    return this.request<T>(path);
  }

  post<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  }

  patch<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: "PATCH", body: JSON.stringify(body) });
  }

  put<T>(path: string, body: unknown) {
    return this.request<T>(path, { method: "PUT", body: JSON.stringify(body) });
  }

  delete<T>(path: string, body?: unknown) {
    return this.request<T>(path, {
      method: "DELETE",
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  }

  async login(
    email: string,
    password: string,
    rememberMe: boolean,
    code?: string
  ): Promise<LoginResponse> {
    return normalizeLoginResponse(
      await this.post<unknown>("/auth/login", { email, password, rememberMe, code })
    );
  }

  async session(): Promise<LoginResponse> {
    return normalizeLoginResponse(await this.get<unknown>("/auth/session"));
  }

  logout() {
    return this.post<{ message: string }>("/auth/logout");
  }

  async me(): Promise<AuthenticatedStaff> {
    return normalizeAuthenticatedStaff(await this.get<unknown>("/auth/me"));
  }

  dashboardOverview(range: DashboardRange = 30) {
    return this.get<DashboardOverview>(`/dashboard/overview?range=${range}`);
  }

  forgotPassword(email: string) {
    return this.post<{ message: string }>("/auth/forgot-password", {
      email
    });
  }

  resetPassword(token: string, password: string) {
    return this.post<{ message: string }>("/auth/reset-password", { token, password });
  }

  pages(query = "") {
    return this.get<
      PaginatedResponse<CmsPage> & {
        sourceTemplates?: Pick<CmsTemplateLineage, "id" | "nameAr" | "nameEn">[];
      }
    >(`/cms/pages${query}`);
  }

  pageOptions() {
    return this.get<CmsPage[]>("/cms/pages/options");
  }

  pageSlugAvailability(slug: string, language: "ar" | "en", excludeId?: string) {
    const params = new URLSearchParams({ slug, language });
    if (excludeId) params.set("excludeId", excludeId);
    return this.get<{ available: boolean; slug: string }>(
      `/cms/pages/slug-availability?${params.toString()}`
    );
  }

  page(id: string) {
    return this.get<CmsPage>(`/cms/pages/${id}`);
  }

  createPage(payload: unknown) {
    return this.post<CmsPage>("/cms/pages", payload);
  }

  createEditorialPage(scope: "features" | "blogs", payload: unknown) {
    return this.post<CmsPage>(`/cms/pages/${scope}`, payload);
  }

  editBlogPageTaxonomy(pageId: string, payload: unknown) {
    return this.patch<BlogPost>(`/cms/pages/blogs/${pageId}/taxonomy`, payload);
  }

  blogPageSettings(pageId: string) {
    return this.get<{ post: BlogPost | null }>(`/cms/pages/blogs/${pageId}/settings`);
  }

  scheduleBlogPost(postId: string, scheduledAt: string | null, expectedPageVersion: number) {
    return this.patch<{ scheduledAt: string | null; pageVersion: number }>(
      `/content/blog-posts/${postId}/schedule`,
      { scheduledAt, expectedPageVersion }
    );
  }

  updatePage(id: string, payload: unknown) {
    return this.patch<CmsPage>(`/cms/pages/${id}`, payload);
  }

  publishPage(id: string) {
    return this.post<CmsPage>(`/cms/pages/${id}/publish`);
  }

  unpublishPage(id: string) {
    return this.post<CmsPage>(`/cms/pages/${id}/unpublish`);
  }

  bulkPageStatus(ids: string[], status: "DRAFT" | "PUBLISHED") {
    return this.patch<{ updatedCount: number }>("/cms/pages/bulk-status", { ids, status });
  }

  previewPage(id: string) {
    return this.get<CmsPagePreview>(`/cms/pages/${id}/preview-data`);
  }

  siteSettings() {
    return this.get<SiteSettings>("/settings/site");
  }

  updateSiteSettings(payload: unknown) {
    return this.patch<SiteSettings>("/settings/site", payload);
  }

  branding() {
    return this.get<BrandingSnapshot>("/settings/branding");
  }

  updateBranding(payload: BrandingSettings | BrandingUpdate) {
    return this.patch<BrandingSnapshot>("/settings/branding", serializeBrandingUpdate(payload));
  }

  externalLinks() {
    return this.get<ExternalLink[]>("/settings/external-links");
  }

  async appDownloadMetrics(subjectId: string): Promise<AppDownloadMetrics> {
    const response = await this.get<unknown>(
      `/cms/app-download-metrics/${encodeURIComponent(subjectId)}`
    );
    return appDownloadMetricsResponseSchema.parse(response);
  }

  createExternalLink(payload: unknown) {
    return this.post<ExternalLink>("/settings/external-links", payload);
  }

  updateExternalLink(id: string, payload: unknown) {
    return this.patch<ExternalLink>(`/settings/external-links/${id}`, payload);
  }

  disableExternalLink(id: string) {
    return this.delete<ExternalLink>(`/settings/external-links/${id}`);
  }

  media(query = "") {
    return this.get<PaginatedResponse<MediaFile>>(`/media${query}`);
  }

  mediaOptions() {
    return this.get<MediaFile[]>("/media/options");
  }

  mediaFolders() {
    return this.get<MediaFoldersResponse>("/media/folders");
  }

  uploadMedia(formData: FormData) {
    return this.request<MediaFile>("/media/upload", { method: "POST", body: formData });
  }

  updateMedia(id: string, payload: unknown) {
    return this.patch<MediaFile>(`/media/${id}`, payload);
  }

  mediaUsages(id: string) {
    return this.get<{ items: MediaUsage[]; totalItems: number }>(`/media/${id}/usages`);
  }

  mediaLocation(id: string, query = "") {
    return this.get<{ found: boolean; page: number; index: number }>(
      `/media/${id}/location${query}`
    );
  }

  editMediaImage(id: string, payload: unknown) {
    return this.post<MediaFile>(`/media/${id}/edit`, payload);
  }

  deleteMediaPermanently(id: string) {
    return this.delete<{ id: string }>(`/media/${id}/permanent`);
  }

  bulkMediaAction(payload: unknown) {
    return this.patch<{ updatedCount?: number; deletedCount?: number }>("/media/bulk", payload);
  }

  createMediaFolder(payload: unknown) {
    return this.post<MediaFolder>("/media/folders", payload);
  }

  updateMediaFolder(id: string, payload: unknown) {
    return this.patch<MediaFolder>(`/media/folders/${id}`, payload);
  }

  deleteMediaFolder(
    id: string,
    payload: {
      mode: "MOVE_CONTENTS" | "DELETE_CONTENTS";
      destinationFolderId?: string | null;
    }
  ) {
    return this.delete<{ id: string; deletedFileCount?: number; deletedFolderCount?: number }>(
      `/media/folders/${id}`,
      payload
    );
  }

  submissions() {
    return this.get<FormSubmission[]>("/forms/submissions");
  }

  submission(id: string) {
    return this.get<FormSubmission>(`/forms/submissions/${id}`);
  }

  updateSubmissionStatus(id: string, status: string) {
    return this.patch<FormSubmission>(`/forms/submissions/${id}/status`, { status });
  }

  requestTypes() {
    return this.get<RequestType[]>("/forms/request-types");
  }

  createRequestType(payload: unknown) {
    return this.post<RequestType>("/forms/request-types", payload);
  }

  updateRequestType(id: string, payload: unknown) {
    return this.patch<RequestType>(`/forms/request-types/${id}`, payload);
  }

  exportSubmissionsCsv(signal?: AbortSignal) {
    return this.request<string>(
      "/forms/submissions/export.csv",
      { cache: "no-store", signal },
      "csv"
    );
  }

  contentList<T>(endpoint: string) {
    return this.get<T[]>(`/content/${endpoint}`);
  }

  contentItem<T>(endpoint: string, id: string) {
    return this.get<T>(`/content/${endpoint}/${id}`);
  }

  createContent<T>(endpoint: string, payload: unknown) {
    return this.post<T>(`/content/${endpoint}`, payload);
  }

  updateContent<T>(endpoint: string, id: string, payload: unknown) {
    return this.patch<T>(`/content/${endpoint}/${id}`, payload);
  }

  featureCategories() {
    return this.contentList<FeatureCategory>("feature-categories");
  }

  features() {
    return this.contentList<FeatureMetadata>("features");
  }

  upsertFeature(pageId: string, payload: unknown) {
    return this.put<FeatureMetadata>(`/content/features/${pageId}`, payload);
  }

  blogPosts() {
    return this.contentList<BlogPost>("blog-posts");
  }

  blogCategories() {
    return this.contentList<BlogCategory>("blog-categories");
  }

  blogTags() {
    return this.contentList<BlogTag>("blog-tags");
  }

  faqs() {
    return this.contentList<FAQItem>("faqs");
  }

  onboardingVideos() {
    return this.contentList<OnboardingVideo>("onboarding-videos");
  }

  onboardingCategories() {
    return this.contentList<OnboardingCategory>("onboarding-categories");
  }

  pricingPlans() {
    return this.contentList<PricingPlan>("pricing-plans");
  }

  pricingModules() {
    return this.contentList<PricingModule>("pricing-modules");
  }

  pricingModuleUsage(id: string) {
    return this.get<PricingModuleUsage>(`/content/pricing-modules/${encodeURIComponent(id)}/usage`);
  }

  deletePricingItem(
    endpoint: "pricing-modules" | "pricing-plans",
    id: string,
    updatedAt: string,
    usageVersion?: string
  ) {
    const query = new URLSearchParams({ updatedAt });
    if (endpoint === "pricing-modules" && usageVersion) query.set("usageVersion", usageVersion);
    return this.delete<{ id: string; deleted: true }>(
      `/content/${endpoint}/${encodeURIComponent(id)}?${query}`
    );
  }

  pricingComparisonRows() {
    return this.contentList<PricingComparisonRow>("pricing-comparison-rows");
  }

  navigationItems() {
    return this.get<NavigationItem[]>("/navigation");
  }

  navigationItem(id: string) {
    return this.get<NavigationItem>(`/navigation/items/${id}`);
  }

  reorderNavigation(items: { id: string; ordering: number; expectedVersion: number }[]) {
    return this.patch<NavigationItem[]>("/navigation/reorder", { items });
  }

  createNavigationItem(payload: unknown) {
    return this.post<NavigationItem>("/navigation/items", payload);
  }

  removeNavigationItem(id: string, expectedVersion: number) {
    return this.delete<{ id: string; retainedForFooter: boolean }>(
      `/navigation/items/${id}?expectedVersion=${expectedVersion}`
    );
  }

  updateNavigationItem(id: string, payload: unknown) {
    return this.patch<NavigationItem>(`/navigation/items/${id}`, payload);
  }

  footerSections() {
    return this.get<FooterSection[]>("/footer");
  }

  createFooterSection(payload: unknown) {
    return this.post<FooterSection>("/footer/sections", payload);
  }

  footerSection(id: string) {
    return this.get<FooterSection>(`/footer/sections/${id}`);
  }

  reorderFooter(sections: { id: string; ordering: number; expectedVersion: number }[]) {
    return this.patch<FooterSection[]>("/footer/reorder", { sections });
  }

  updateFooterSection(id: string, payload: unknown) {
    return this.patch<FooterSection>(`/footer/sections/${id}`, payload);
  }
}
