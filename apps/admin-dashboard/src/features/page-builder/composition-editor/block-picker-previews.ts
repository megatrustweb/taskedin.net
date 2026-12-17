import { buildBlocksLibraryQuery } from "../blocks/blocks-library-view";
import type { BlockListResponse } from "../types";
import type { BlockOption, LoadBlockDefinition, PickerBlockSource } from "./types";

const pageSize = 10;

// Match the active catalogue's filter and sort order. Only cards that enter the
// viewport request a projection, sharing one request per page of results.
export function createPickerPreviewLoader(
  source: PickerBlockSource,
  matches: readonly BlockOption[],
  filters: Readonly<{ search: string; category: string; family: string }>
): LoadBlockDefinition {
  const pages = new Map<number, Promise<BlockListResponse>>();
  const positions = new Map(matches.map(({ id }, index) => [id, Math.floor(index / pageSize) + 1]));

  return async (id) => {
    const page = positions.get(id);
    if (!page) return source.block(id);

    let request = pages.get(page);
    if (!request) {
      const query = buildBlocksLibraryQuery({
        ...filters,
        search: filters.search.trim().slice(0, 120),
        page,
        pageFilter: "",
        pageSize,
        status: "ACTIVE",
        view: "grid"
      });
      request = source.listBlocks(query).catch((error: unknown) => {
        pages.delete(page);
        throw error;
      });
      pages.set(page, request);
    }

    const item = (await request).items.find((candidate) => candidate.id === id);
    // A concurrent catalogue edit may have moved the requested block.
    if (!item?.preview) return source.block(id);
    return { ...item, ...item.preview };
  };
}
