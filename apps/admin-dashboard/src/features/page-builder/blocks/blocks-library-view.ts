import type { PaginationMeta } from "../types";

export type BlocksLibraryView = "table" | "grid";
export const blockPageSizes = [10, 20, 50, 100] as const;
export const blocksViewStorageKey = "taskedin.admin.blocks.view";
export const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false
};

export function parseBlocksLibraryView(value: string | null): BlocksLibraryView {
  return value === "grid" ? "grid" : "table";
}

export interface BlocksLibraryQueryInput {
  category: string;
  family?: string;
  page: number;
  pageFilter: string;
  pageSize: number;
  search: string;
  status: string;
  view: BlocksLibraryView;
}

export function buildBlocksLibraryQuery(input: BlocksLibraryQueryInput): string {
  const params = new URLSearchParams({
    page: String(input.page),
    pageSize: String(input.pageSize)
  });
  if (input.search) params.set("search", input.search);
  if (input.category) params.set("category", input.category);
  if (input.family) params.set("family", input.family);
  if (input.status) params.set("status", input.status);
  if (input.pageFilter) params.set("pageId", input.pageFilter);
  if (input.view === "grid") params.set("includePreview", "true");
  return `?${params.toString()}`;
}

export interface BlocksRequestState<Data> {
  data: Data | null;
  error: string | null;
  identity: string;
  isLoading: boolean;
  requestId: number;
}

export function beginBlocksRequest<Data>(
  state: BlocksRequestState<Data>,
  identity: string,
  requestId: number
): BlocksRequestState<Data> {
  return { ...state, error: null, identity, isLoading: true, requestId };
}

export function applyBlocksRequestSuccess<Data>(
  state: BlocksRequestState<Data>,
  identity: string,
  requestId: number,
  data: Data
): BlocksRequestState<Data> {
  return state.identity === identity && state.requestId === requestId
    ? { data, error: null, identity, isLoading: false, requestId }
    : state;
}

export function applyBlocksRequestFailure<Data>(
  state: BlocksRequestState<Data>,
  identity: string,
  requestId: number,
  error: unknown
): BlocksRequestState<Data> {
  if (state.identity !== identity || state.requestId !== requestId) return state;
  void error;
  return {
    ...state,
    error: "LOAD_FAILED",
    isLoading: false
  };
}

export function shouldShowBlocksGridSkeleton({
  blocks,
  isLoading,
  view
}: Readonly<{
  blocks: readonly { preview?: unknown }[];
  isLoading: boolean;
  view: BlocksLibraryView;
}>): boolean {
  return view === "grid" && isLoading && blocks.some((block) => !block.preview);
}
