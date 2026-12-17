import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";
import { hasRequiredPermissions } from "../../common/guards/permission-utils.js";
import { PrismaService } from "../../database/prisma.service.js";
import { blogCardFields } from "../../public/blog-card-fields.js";
import { pageMetadata } from "../pages/page-persistence.js";
import { PreviewMediaService } from "../shared/preview-media.service.js";
import { SectionWriteValidationService } from "../shared/section-write-validation.service.js";
import type { CreatePrivatePreviewDto, PreviewDraftDto } from "./private-preview.dto.js";
import { PrivatePreviewStore } from "./private-preview.store.js";

const previewSectionFields = {
  id: true,
  version: true,
  status: true,
  ordering: true,
  config: true,
  contentAr: true,
  contentEn: true,
  widgetDefinition: { select: { id: true, key: true, nameAr: true, nameEn: true } }
} as const;

export function authorizePrivatePreview(
  purpose: string,
  input: CreatePrivatePreviewDto,
  permissions: readonly string[]
) {
  const required = ["pages.read", "pages.write"];
  if (input.drafts.length) required.push("page_builder.write");
  if (purpose === "BLOG_POST") required.push("blog.read");
  if (purpose === "FEATURE_DETAIL") required.push("features.read");
  if (input.blog) required.push("blog.write");
  if (!hasRequiredPermissions(permissions, required)) throw new ForbiddenException();
  if (input.blog && purpose !== "BLOG_POST") throw new BadRequestException();
}

function conflict(): never {
  throw new ConflictException({ code: "COMPOSITION_CONFLICT" });
}

export function indexPreviewDrafts(
  sections: readonly { id: string; version: number }[],
  drafts: readonly PreviewDraftDto[]
) {
  const owned = new Map(sections.map(({ id, version }) => [id, version]));
  const result = new Map<string, PreviewDraftDto>();
  for (const draft of drafts) {
    if (owned.get(draft.id) !== draft.version || result.has(draft.id)) conflict();
    result.set(draft.id, draft);
  }
  return result;
}

@Injectable()
export class PrivatePreviewService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SectionWriteValidationService)
    private readonly validation: SectionWriteValidationService,
    @Inject(PreviewMediaService) private readonly media: PreviewMediaService,
    @Inject(PrivatePreviewStore) private readonly store: PrivatePreviewStore
  ) {}

  async create(id: string, input: CreatePrivatePreviewDto, permissions: readonly string[]) {
    const source = await this.prisma.page.findUnique({
      where: { id },
      select: {
        id: true,
        purpose: true,
        version: true,
        publishedAt: true,
        updatedAt: true,
        widgets: { select: previewSectionFields, orderBy: [{ ordering: "asc" }, { id: "asc" }] },
        blogPost: { select: blogCardFields }
      }
    });
    if (!source) throw new NotFoundException();
    authorizePrivatePreview(source.purpose, input, permissions);
    if (
      source.version !== input.expectedVersion ||
      (input.blog && source.version !== input.blog.expectedVersion)
    )
      conflict();

    const drafts = indexPreviewDrafts(source.widgets, input.drafts);
    const widgets = [];
    for (const section of source.widgets) {
      const draft = drafts.get(section.id);
      if (!(draft?.visible ?? section.status === "ACTIVE")) continue;
      const { id, widgetDefinition, ordering } = section;
      // Renderer identity, order and ownership are always taken from the current page.
      const value = draft?.content
        ? await this.validation.validate({
            rendererDefinitionId: widgetDefinition.id,
            ...draft.content
          })
        : section;
      const isolated = widgetDefinition.key === CUSTOM_CODE_RENDERER_KEY;
      const config = isolated
        ? { ...objectValue(value.config), javascript: "", javascriptEnabled: false }
        : value.config;
      widgets.push({
        id,
        widgetDefinition,
        ordering,
        status: "ACTIVE" as const,
        config,
        contentAr: value.contentAr,
        contentEn: value.contentEn
      });
    }

    const metadata = pageMetadata(input);
    const blogPost =
      source.purpose === "BLOG_POST" && source.blogPost
        ? {
            ...source.blogPost,
            ...(await this.draftBlog(input)),
            titleAr: metadata.titleAr,
            titleEn: metadata.titleEn,
            slugAr: metadata.slugAr,
            slugEn: metadata.slugEn
          }
        : undefined;
    const sections = widgets.map((widget) => ({ ...widget, key: widget.id }));
    const assets = await this.media.forSections([
      ...sections,
      {
        key: "metadata",
        contentAr: metadata.seoJson,
        contentEn: metadata.ogJson,
        config: { coverMediaId: blogPost?.coverMediaId }
      }
    ]);
    const media = [...new Map([...assets.values()].flat().map((item) => [item.id, item])).values()];
    // Use the selected parent, including an unsaved change. Only published route
    // labels can accompany an otherwise private page into a shared preview.
    const parent =
      metadata.parentId && metadata.parentId !== id
        ? await this.prisma.page.findFirst({
            where: { id: metadata.parentId, status: "PUBLISHED" },
            select: {
              id: true,
              purpose: true,
              slugAr: true,
              slugEn: true,
              titleAr: true,
              titleEn: true
            }
          })
        : null;
    const page = {
      id,
      parent,
      purpose: source.purpose,
      ...metadata,
      indexable: false,
      publishedAt: source.publishedAt,
      updatedAt: source.updatedAt,
      widgets,
      blogPost
    };
    return this.store.issue({ page, language: input.language, media });
  }

  private async draftBlog({ blog }: CreatePrivatePreviewDto) {
    if (!blog) return {};
    const { categoryId, tagIds } = blog;
    const [category, tags] = await Promise.all([
      categoryId
        ? this.prisma.blogCategory.findUnique({
            where: { id: categoryId },
            select: blogCardFields.category.select
          })
        : null,
      tagIds?.length
        ? this.prisma.blogTag.findMany({
            where: { id: { in: tagIds } },
            select: blogCardFields.tags.select.tag.select
          })
        : []
    ]);
    if ((categoryId && !category) || tags.length !== (tagIds?.length ?? 0))
      throw new BadRequestException();
    return {
      category,
      tags: tags.map((tag) => ({ tag })),
      excerptAr: blog.excerptAr,
      excerptEn: blog.excerptEn,
      ctaLabelAr: blog.ctaLabelAr,
      ctaLabelEn: blog.ctaLabelEn,
      authorNameAr: blog.authorNameAr,
      authorNameEn: blog.authorNameEn,
      readingTimeMinutesAr: blog.readingTimeMinutesAr,
      readingTimeMinutesEn: blog.readingTimeMinutesEn,
      coverMediaId: blog.coverMediaId,
      isFeatured: blog.isFeatured,
      featuredOrder: blog.featuredOrder
    };
  }
}

function objectValue(value: unknown) {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}
