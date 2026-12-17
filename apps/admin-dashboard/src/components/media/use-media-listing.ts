import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { folderAncestors } from "../../lib/media-folders";
import type { MediaFile, MediaFolder, PaginationMeta } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useSnackbar } from "../snackbar-provider";
import type { FolderFlyoutState } from "./media-folder-tree";

type MediaView = "table" | "grid";
export type MediaFocusRequest = { id: string; token: number };
const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false
};

interface ListingOptions {
  allowedCategories?: readonly string[];
  focusRequest?: MediaFocusRequest | null;
  refreshSignal: number;
}

export type MediaListing = ReturnType<typeof useMediaListing>;

/** The picker and the full library use the same query, pagination and post-upload focus. */
export function useMediaListing({
  allowedCategories,
  focusRequest,
  refreshSignal
}: ListingOptions) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { notify } = useSnackbar();
  const [items, setItems] = useState<MediaFile[]>([]);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [unfiledCount, setUnfiledCount] = useState(0);
  const [pagination, setPagination] = useState(emptyPagination);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [fileType, setFileType] = useState("");
  const [folder, setFolder] = useState("all");
  const [sort, setSort] = useState("updated-desc");
  const [view, setView] = useState<MediaView>("table");
  const [foldersCollapsed, setFoldersCollapsed] = useState(false);
  const [folderFlyout, setFolderFlyout] = useState<FolderFlyoutState | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(() => new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const browserRef = useRef<HTMLDivElement>(null);
  const skipNextSearchPageResetRef = useRef(false);
  const currentSearchRef = useRef("");
  currentSearchRef.current = search;

  const activeFolder = useMemo(
    () => folders.find((candidate) => candidate.id === folder) ?? null,
    [folder, folders]
  );
  const filtersApplied = Boolean(search || fileType || sort !== "updated-desc");

  useEffect(() => {
    if (!error) return;
    notify({ title: t("media.browser.actionFailed"), message: error, tone: "error" });
  }, [error, notify, t]);

  useEffect(() => {
    const saved = window.localStorage.getItem("taskedin.admin.media.view");
    if (saved === "grid" || saved === "table") setView(saved);
    setFoldersCollapsed(
      window.localStorage.getItem("taskedin.admin.media.folders-collapsed") === "true"
    );
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      if (skipNextSearchPageResetRef.current) skipNextSearchPageResetRef.current = false;
      else setPage(1);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [debouncedSearch, fileType, folder, page, pageSize, sort]);

  const loadFolders = useCallback(async () => {
    const response = await api.mediaFolders();
    setFolders(response.items);
    setUnfiledCount(response.unfiledCount);
  }, [api]);

  useEffect(() => {
    void loadFolders().catch((loadError: unknown) =>
      setError(localizeAdminError(loadError, i18n, "media.errors.folders"))
    );
  }, [i18n, loadFolders, reloadToken, refreshSignal]);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      folder,
      sort
    });
    if (debouncedSearch) query.set("search", debouncedSearch);
    if (fileType) query.set("fileType", fileType);
    if (allowedCategories?.length) query.set("categories", allowedCategories.join(","));
    setIsLoading(true);
    setError(null);
    void api
      .media(`?${query.toString()}`)
      .then((response) => {
        if (!active) return;
        setItems(response.items);
        setPagination(response.pagination);
        if (response.pagination.page !== page) setPage(response.pagination.page);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, i18n, "media.errors.load"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    allowedCategories,
    api,
    debouncedSearch,
    fileType,
    folder,
    page,
    pageSize,
    refreshSignal,
    reloadToken,
    sort,
    i18n
  ]);

  // Resolve a newly uploaded file against the server's sort before focusing it in the DOM.
  useEffect(() => {
    if (!focusRequest) return;
    let active = true;
    const query = new URLSearchParams({
      page: "1",
      pageSize: String(pageSize),
      folder: "all",
      sort
    });
    if (allowedCategories?.length) query.set("categories", allowedCategories.join(","));
    if (currentSearchRef.current) skipNextSearchPageResetRef.current = true;
    setSearch("");
    setDebouncedSearch("");
    setFileType("");
    setFolder("all");
    void api
      .mediaLocation(focusRequest.id, `?${query.toString()}`)
      .then((location) => {
        if (!active) return;
        if (!location.found) {
          setError(t("media.browser.focusMissing"));
          return;
        }
        setPendingFocusId(focusRequest.id);
        setPage(location.page);
      })
      .catch((focusError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(focusError, i18n, "media.browser.locateError"));
      });
    return () => {
      active = false;
    };
  }, [allowedCategories, api, focusRequest, i18n, pageSize, sort, t]);

  useEffect(() => {
    if (!pendingFocusId || isLoading || !items.some((item) => item.id === pendingFocusId)) return;
    const frame = window.requestAnimationFrame(() => {
      const target = browserRef.current?.querySelector<HTMLElement>(
        `[data-media-id="${CSS.escape(pendingFocusId)}"]`
      );
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      target.focus({ preventScroll: true });
      target.classList.add("is-media-focus");
      window.setTimeout(() => target.classList.remove("is-media-focus"), 1800);
      setPendingFocusId(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isLoading, items, pendingFocusId]);

  function selectFolder(next: string) {
    setFolder(next);
    setPage(1);
    setSelectedIds(new Set());
    if (next !== "all" && next !== "root") {
      setExpandedFolderIds((current) => {
        const expanded = new Set(current);
        folderAncestors(folders, next).forEach((candidate) => expanded.add(candidate.id));
        return expanded;
      });
    }
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setFileType("");
    setSort("updated-desc");
    setPage(1);
  }

  function changeView(next: MediaView) {
    setView(next);
    window.localStorage.setItem("taskedin.admin.media.view", next);
  }

  function toggleFoldersCollapsed() {
    setFolderFlyout(null);
    setFoldersCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem("taskedin.admin.media.folders-collapsed", String(next));
      return next;
    });
  }

  function openFolderFlyout(nextFolder: MediaFolder, anchor: DOMRect) {
    const flyoutWidth = 248;
    const documentIsRtl = document.documentElement.dir === "rtl";
    const preferredLeft = documentIsRtl ? anchor.left - flyoutWidth - 8 : anchor.right + 8;
    const left = Math.max(8, Math.min(preferredLeft, window.innerWidth - flyoutWidth - 8));
    setFolderFlyout((current) =>
      current?.folderId === nextFolder.id
        ? null
        : { folderId: nextFolder.id, left, top: Math.max(8, anchor.top - 6) }
    );
  }

  return {
    browserRef,
    items,
    folders,
    unfiledCount,
    pagination,
    setPage,
    setPageSize,
    search,
    setSearch,
    fileType,
    setFileType,
    folder,
    sort,
    setSort,
    view,
    foldersCollapsed,
    folderFlyout,
    setFolderFlyout,
    selectedIds,
    setSelectedIds,
    expandedFolderIds,
    setExpandedFolderIds,
    isLoading,
    setError,
    activeFolder,
    filtersApplied,
    selectFolder,
    clearFilters,
    changeView,
    toggleFoldersCollapsed,
    openFolderFlyout,
    reload: () => setReloadToken((current) => current + 1)
  };
}
