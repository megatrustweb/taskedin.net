import { ForbiddenException } from "@nestjs/common";

import { hasRequiredPermissions } from "../../common/guards/permission-utils.js";
import type { PrismaService } from "../../database/prisma.service.js";
import { blogCardFields } from "../../public/blog-card-fields.js";
import type { PreviewMediaService, PreviewSectionData } from "../shared/preview-media.service.js";

export async function previewPageData<
  Page extends {
    id: string;
    purpose: string;
    sections: unknown[];
  }
>(
  prisma: PrismaService,
  previewMedia: PreviewMediaService,
  page: Page,
  permissions: readonly string[]
) {
  if (
    page.purpose === "BLOG_POST" &&
    !hasRequiredPermissions(permissions, ["pages.read", "blog.read"])
  ) {
    throw new ForbiddenException();
  }
  const blogPost =
    page.purpose === "BLOG_POST"
      ? await prisma.blogPost.findUnique({
          where: { pageId: page.id },
          select: blogCardFields
        })
      : null;

  // Identical blocks can appear more than once, so key by position. Collect
  // media for both languages and the linked cover in one database query.
  const sections = page.sections.map((section, index) => ({
    ...(section as PreviewSectionData),
    key: String(index)
  }));
  if (blogPost?.coverMediaId) {
    sections.push({
      key: "cover",
      contentAr: null,
      contentEn: null,
      config: { coverMediaId: blogPost.coverMediaId }
    });
  }
  const bySection = await previewMedia.forSections(sections);
  const media = new Map([...bySection.values()].flat().map((item) => [item.id, item]));
  return { page: blogPost ? { ...page, blogPost } : page, media: [...media.values()] };
}
