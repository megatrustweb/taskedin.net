import { Inject, Injectable } from "@nestjs/common";
import type { PublicMedia } from "@taskedin/shared-types-validation";

import { PrismaService } from "../../database/prisma.service.js";
import { collectPublicMediaIds, projectPublicMedia } from "../../public/public-media.js";

export const previewMediaIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PreviewSectionData {
  key?: string;
  contentAr: unknown;
  contentEn: unknown;
  config?: unknown;
}

@Injectable()
export class PreviewMediaService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async forSection(section: PreviewSectionData): Promise<PublicMedia[]> {
    const key = section.key ?? "section";
    return (await this.forSections([{ ...section, key }])).get(key) ?? [];
  }

  async forSections(
    sections: readonly (PreviewSectionData & { key: string })[]
  ): Promise<Map<string, PublicMedia[]>> {
    const idsBySection = new Map(
      sections.map((section) => [
        section.key,
        collectPublicMediaIds({
          contentAr: section.contentAr,
          contentEn: section.contentEn,
          config: section.config
        }).filter((id) => previewMediaIdPattern.test(id))
      ])
    );
    const mediaIds = [...new Set([...idsBySection.values()].flat())];
    if (mediaIds.length === 0) {
      return new Map(sections.map(({ key }) => [key, []]));
    }

    const rows = await this.prisma.mediaFile.findMany({
      where: { id: { in: mediaIds }, deletedAt: null }
    });
    return new Map(
      [...idsBySection].map(([key, sectionIds]) => [key, projectPublicMedia(sectionIds, rows)])
    );
  }
}
