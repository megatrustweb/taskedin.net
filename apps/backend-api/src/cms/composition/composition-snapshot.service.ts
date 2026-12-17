import { BadRequestException, Injectable } from "@nestjs/common";
import { retiredHeroMediaFields } from "@taskedin/shared-types-validation";

export interface OwnedSectionData<
  ContentAr extends Record<string, unknown> = Record<string, unknown>,
  ContentEn extends Record<string, unknown> = Record<string, unknown>,
  Config extends Record<string, unknown> | null = Record<string, unknown> | null
> {
  blockDefinitionId: string;
  contentAr: ContentAr;
  contentEn: ContentEn;
  config: Config;
}

interface BlockSnapshotSource {
  id: string;
  status: string;
  defaultContentAr: unknown;
  defaultContentEn: unknown;
  defaultConfig: unknown;
}

interface TemplateSectionSnapshotSource {
  blockDefinitionId: string;
  contentAr: unknown;
  contentEn: unknown;
  config: unknown;
}

@Injectable()
export class CompositionSnapshotService {
  fromBlock<
    ContentAr extends Record<string, unknown>,
    ContentEn extends Record<string, unknown>,
    Config extends Record<string, unknown> | null
  >(block: {
    id: string;
    status: string;
    defaultContentAr: ContentAr;
    defaultContentEn: ContentEn;
    defaultConfig: Config;
  }): OwnedSectionData<ContentAr, ContentEn, Config>;
  fromBlock(block: BlockSnapshotSource): OwnedSectionData;
  fromBlock(block: BlockSnapshotSource): OwnedSectionData {
    if (block.status !== "ACTIVE") {
      throw new BadRequestException("Only active Blocks can be added to a composition.");
    }
    return this.copy({
      blockDefinitionId: block.id,
      contentAr: requireJsonObject(block.defaultContentAr, "Block Arabic defaults"),
      contentEn: requireJsonObject(block.defaultContentEn, "Block English defaults"),
      config: requireNullableJsonObject(block.defaultConfig, "Block settings")
    });
  }

  fromTemplateSection<
    ContentAr extends Record<string, unknown>,
    ContentEn extends Record<string, unknown>,
    Config extends Record<string, unknown> | null
  >(section: {
    blockDefinitionId: string;
    contentAr: ContentAr;
    contentEn: ContentEn;
    config: Config;
  }): OwnedSectionData<ContentAr, ContentEn, Config>;
  fromTemplateSection(section: TemplateSectionSnapshotSource): OwnedSectionData;
  fromTemplateSection(section: TemplateSectionSnapshotSource): OwnedSectionData {
    return this.copy({
      blockDefinitionId: section.blockDefinitionId,
      contentAr: requireJsonObject(section.contentAr, "Section Arabic content"),
      contentEn: requireJsonObject(section.contentEn, "Section English content"),
      config: requireNullableJsonObject(section.config, "Section settings")
    });
  }

  private copy<Data extends OwnedSectionData>(data: Data): Data {
    const copy = structuredClone(data);
    const presentation = copy.config?.presentation;
    if (
      copy.config &&
      presentation &&
      typeof presentation === "object" &&
      "preset" in presentation &&
      presentation.preset === "homeHeroV2"
    ) {
      for (const field of retiredHeroMediaFields) delete copy.config[field];
    }
    return copy;
  }
}

function requireJsonObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new BadRequestException(`${label} must be a JSON object.`);
  }
  return value as Record<string, unknown>;
}

function requireNullableJsonObject(value: unknown, label: string): Record<string, unknown> | null {
  return value === null ? null : requireJsonObject(value, label);
}
