import type { DeletionTarget, DeletionReview, DeletionRequest } from "./deletion/model";
import type {
  BlockDefaultsInput,
  BlockDefinition,
  BlockListResponse,
  BlockUsageKind,
  BlockUsageOwner,
  CreateTemplateInput,
  DuplicateTemplateInput,
  OwnerVersionInput,
  PageCompositionResponse,
  PaginatedResponse,
  SectionAddInput,
  SectionContentInput,
  SectionHistoryInput,
  SectionHistoryResult,
  SectionMutationResponse,
  SectionOrderInput,
  SectionVersionInput,
  TemplateDependencies,
  TemplateDetail,
  TemplateSection,
  TemplateSummary,
  UpdateTemplateInput
} from "./types";

export interface PageBuilderTransport {
  get<Result>(path: string): Promise<Result>;
  post<Result>(path: string, body?: unknown): Promise<Result>;
  patch<Result>(path: string, body: unknown): Promise<Result>;
  delete<Result>(path: string, body?: unknown): Promise<Result>;
}

export interface PageBuilderApi {
  restorePageSections(
    pageId: string,
    input: SectionHistoryInput
  ): Promise<PageCompositionResponse & SectionHistoryResult>;
  restoreTemplateSections(
    templateId: string,
    input: SectionHistoryInput
  ): Promise<SectionHistoryResult>;
  listBlocks(query?: string): Promise<BlockListResponse>;
  blockUsage(
    id: string,
    kind: BlockUsageKind,
    page: number,
    pageSize: number
  ): Promise<PaginatedResponse<BlockUsageOwner>>;
  block(id: string): Promise<BlockDefinition>;
  updateBlockDefaults(id: string, input: BlockDefaultsInput): Promise<BlockDefinition>;
  listTemplates(query?: string): Promise<PaginatedResponse<TemplateSummary>>;
  templateKeyAvailability(
    key: string,
    excludeId?: string
  ): Promise<{ available: boolean; key: string }>;
  template(id: string): Promise<TemplateDetail>;
  createTemplate(input: CreateTemplateInput): Promise<TemplateDetail>;
  updateTemplate(id: string, input: UpdateTemplateInput): Promise<TemplateDetail>;
  duplicateTemplate(id: string, input: DuplicateTemplateInput): Promise<TemplateDetail>;
  setTemplateStatus(
    id: string,
    input: { status: "DRAFT" | "ACTIVE" | "ARCHIVED"; expectedVersion: number }
  ): Promise<TemplateDetail>;
  templateDependencies(id: string): Promise<TemplateDependencies>;
  setBlockStatus(
    id: string,
    input: { status: "ACTIVE" | "ARCHIVED"; expectedVersion: number }
  ): Promise<{ id: string; status: "ACTIVE" | "ARCHIVED"; version: number }>;
  previewDeletion(target: DeletionTarget): Promise<DeletionReview>;
  confirmDeletion(input: DeletionRequest): Promise<{ id: string; count: number }>;
  addTemplateSection(templateId: string, input: SectionAddInput): Promise<SectionMutationResponse>;
  updateTemplateSection(
    templateId: string,
    sectionId: string,
    input: SectionContentInput
  ): Promise<SectionMutationResponse>;
  duplicateTemplateSection(
    templateId: string,
    sectionId: string,
    input: SectionVersionInput
  ): Promise<SectionMutationResponse>;
  setTemplateSectionVisibility(
    templateId: string,
    sectionId: string,
    input: SectionVersionInput & { visible: boolean }
  ): Promise<SectionMutationResponse<Pick<TemplateSection, "id" | "status" | "version">>>;
  reorderTemplateSections(
    templateId: string,
    input: SectionOrderInput
  ): Promise<{
    ownerVersion: number;
    ownerRevision: number;
    sections: SectionOrderInput["sections"];
  }>;
  deleteTemplateSection(
    templateId: string,
    sectionId: string,
    input: SectionVersionInput
  ): Promise<{ ownerVersion: number; ownerRevision: number; removedSectionId: string }>;
  applyPageTemplate(
    pageId: string,
    input: OwnerVersionInput & { templateId: string; mode: "REPLACE" | "APPEND" }
  ): Promise<PageCompositionResponse>;
  addPageSection(pageId: string, input: SectionAddInput): Promise<PageCompositionResponse>;
  updatePageSection(
    pageId: string,
    sectionId: string,
    input: SectionContentInput
  ): Promise<PageCompositionResponse>;
  duplicatePageSection(
    pageId: string,
    sectionId: string,
    input: SectionVersionInput
  ): Promise<PageCompositionResponse>;
  setPageSectionVisibility(
    pageId: string,
    sectionId: string,
    input: SectionVersionInput & { visible: boolean }
  ): Promise<PageCompositionResponse>;
  reorderPageSections(pageId: string, input: SectionOrderInput): Promise<PageCompositionResponse>;
  deletePageSection(
    pageId: string,
    sectionId: string,
    input: SectionVersionInput
  ): Promise<PageCompositionResponse>;
}

export function createPageBuilderApi(transport: PageBuilderTransport): PageBuilderApi {
  const sectionPath = (owner: "pages" | "templates", ownerId: string, sectionId?: string) =>
    `/cms/${owner}/${ownerId}/sections${sectionId ? `/${sectionId}` : ""}`;

  return {
    restorePageSections: (id, input) => transport.post(sectionPath("pages", id, "history"), input),
    restoreTemplateSections: (id, input) =>
      transport.post(sectionPath("templates", id, "history"), input),
    listBlocks: (query = "") => transport.get(`/cms/blocks${query}`),
    blockUsage: (id, kind, page, pageSize) =>
      transport.get(
        `/cms/blocks/${encodeURIComponent(id)}/usage/${kind}?page=${page}&pageSize=${pageSize}`
      ),
    block: (id) => transport.get(`/cms/blocks/${id}`),
    updateBlockDefaults: (id, input) => transport.patch(`/cms/blocks/${id}`, input),
    listTemplates: (query = "") => transport.get(`/cms/templates${query}`),
    templateKeyAvailability: (key, excludeId) => {
      const params = new URLSearchParams({ key });
      if (excludeId) params.set("excludeId", excludeId);
      return transport.get(`/cms/templates/key-availability?${params.toString()}`);
    },
    template: (id) => transport.get(`/cms/templates/${id}`),
    createTemplate: (input) => transport.post("/cms/templates", input),
    updateTemplate: (id, input) => transport.patch(`/cms/templates/${id}`, input),
    duplicateTemplate: (id, input) => transport.post(`/cms/templates/${id}/duplicate`, input),
    setTemplateStatus: (id, input) => transport.patch(`/cms/templates/${id}/status`, input),
    templateDependencies: (id) => transport.get(`/cms/templates/${id}/dependencies`),
    setBlockStatus: (id, input) => transport.patch(`/cms/blocks/${id}/status`, input),
    previewDeletion: (target) => transport.post("/cms/deletions/preview", target),
    confirmDeletion: (input) => transport.post("/cms/deletions/confirm", input),
    addTemplateSection: (templateId, input) =>
      transport.post(sectionPath("templates", templateId), input),
    updateTemplateSection: (templateId, sectionId, input) =>
      transport.patch(sectionPath("templates", templateId, sectionId), input),
    duplicateTemplateSection: (templateId, sectionId, input) =>
      transport.post(`${sectionPath("templates", templateId, sectionId)}/duplicate`, input),
    setTemplateSectionVisibility: (templateId, sectionId, input) =>
      transport.patch(`${sectionPath("templates", templateId, sectionId)}/visibility`, input),
    reorderTemplateSections: (templateId, input) =>
      transport.patch(`${sectionPath("templates", templateId)}/reorder`, input),
    deleteTemplateSection: (templateId, sectionId, input) =>
      transport.delete(`${sectionPath("templates", templateId, sectionId)}?${versionQuery(input)}`),
    applyPageTemplate: (pageId, input) =>
      transport.post(`/cms/pages/${pageId}/apply-template`, input),
    addPageSection: (pageId, input) => transport.post(sectionPath("pages", pageId), input),
    updatePageSection: (pageId, sectionId, input) =>
      transport.patch(sectionPath("pages", pageId, sectionId), input),
    duplicatePageSection: (pageId, sectionId, input) =>
      transport.post(`${sectionPath("pages", pageId, sectionId)}/duplicate`, input),
    setPageSectionVisibility: (pageId, sectionId, input) =>
      transport.patch(`${sectionPath("pages", pageId, sectionId)}/visibility`, input),
    reorderPageSections: (pageId, input) =>
      transport.patch(`${sectionPath("pages", pageId)}/reorder`, input),
    deletePageSection: (pageId, sectionId, input) =>
      transport.delete(`${sectionPath("pages", pageId, sectionId)}?${versionQuery(input)}`)
  };
}

function versionQuery(input: SectionVersionInput): string {
  return `expectedOwnerVersion=${input.expectedOwnerVersion}&expectedSectionVersion=${input.expectedSectionVersion}`;
}
