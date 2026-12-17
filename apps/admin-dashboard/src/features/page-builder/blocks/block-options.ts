import { getBlockMetadata } from "@taskedin/shared-types-validation";
import type { PageBuilderApi } from "../api";
import type { BlockOption } from "../composition-editor/types";
import type { BlockSummary } from "../types";

export function blockToOption(block: BlockSummary): BlockOption {
  return {
    id: block.id,
    key: block.key,
    nameAr: block.nameAr,
    nameEn: block.nameEn,
    descriptionAr: block.descriptionAr,
    descriptionEn: block.descriptionEn,
    category: block.category,
    styleKey: block.styleKey,
    rendererKey: block.renderer?.key ?? "unknown"
  };
}

export async function loadActiveBlocks(api: Pick<PageBuilderApi, "listBlocks">) {
  const load = (page: number) => api.listBlocks(`?status=ACTIVE&page=${page}&pageSize=100`);
  const first = await load(1);
  const blocks = new Map(first.items.map((block) => [block.id, block]));
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    const next = await load(page);
    for (const block of next.items) blocks.set(block.id, block);
    if (!next.pagination.hasNextPage) break;
  }
  return [...blocks.values()];
}

export function filterBlockOptions(
  blocks: BlockOption[],
  category: string,
  family: string,
  search: string
) {
  const needle = search.trim().toLowerCase();
  return blocks.filter((block) => {
    if (category && block.category !== category) return false;
    const metadata = getBlockMetadata(block.key);
    if (family && metadata?.family !== family) return false;
    const names = [
      block.nameAr,
      block.nameEn,
      block.category,
      block.key,
      block.styleKey,
      metadata?.previousAr,
      metadata?.previousEn
    ];
    return !needle || names.some((name) => name?.toLowerCase().includes(needle));
  });
}
