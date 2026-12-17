import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Folder, FolderOpen } from "lucide-react";
import { useEffect, useRef } from "react";
import { folderChildren } from "../../lib/media-folders";
import type { MediaFolder } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";
import { GlobalTooltip } from "../global-tooltip";

export type FolderFlyoutState = { folderId: string; left: number; top: number };

/** Render the expanded hierarchy inline and keep selection separate from disclosure. */
export function FolderBranch({
  activeFolderId,
  collapsed,
  depth,
  expandedIds,
  folders,
  onSelect,
  onCollapsedOpen,
  onToggle,
  parentId
}: Readonly<{
  activeFolderId: string;
  collapsed: boolean;
  depth: number;
  expandedIds: ReadonlySet<string>;
  folders: MediaFolder[];
  onSelect: (folderId: string) => void;
  onCollapsedOpen: (folder: MediaFolder, anchor: DOMRect) => void;
  onToggle: (folderId: string) => void;
  parentId: string | null;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  return folderChildren(folders, parentId).map((folder) => {
    const children = folderChildren(folders, folder.id);
    const expanded = expandedIds.has(folder.id);
    const active = activeFolderId === folder.id;
    const selectButton = (
      <button
        aria-current={active ? "page" : undefined}
        aria-label={
          collapsed
            ? `${folder.name}, ${i18n.plural("media.upload.fileCount", folder._count?.mediaFiles ?? 0)}`
            : undefined
        }
        className="media-folder-row__select"
        onClick={(event) => {
          onSelect(folder.id);
          if (collapsed && children.length) {
            onCollapsedOpen(folder, event.currentTarget.getBoundingClientRect());
          }
        }}
        type="button"
      >
        {active ? (
          <FolderOpen aria-hidden="true" size={17} />
        ) : (
          <Folder aria-hidden="true" size={17} />
        )}
        <span>{folder.name}</span>
        <small>{i18n.number(folder._count?.mediaFiles ?? 0)}</small>
      </button>
    );
    return (
      <div className="media-folder-node" key={folder.id}>
        <div
          className="media-folder-row"
          data-active={active || undefined}
          style={{ paddingInlineStart: `${7 + depth * 16}px` }}
        >
          <GlobalTooltip
            content={`${folder.name} (${folder._count?.mediaFiles ?? 0})`}
            disabled={!collapsed}
            placement="right"
          >
            {selectButton}
          </GlobalTooltip>
          {!collapsed && children.length ? (
            <TableIconButton
              aria-expanded={expanded}
              icon={
                expanded ? (
                  <ChevronDown aria-hidden="true" size={15} />
                ) : (
                  <ChevronRight aria-hidden="true" size={15} />
                )
              }
              label={t(expanded ? "media.folders.collapse" : "media.folders.expand", {
                name: folder.name
              })}
              onClick={() => onToggle(folder.id)}
            />
          ) : !collapsed ? (
            <span className="media-folder-row__spacer" />
          ) : null}
        </div>
        {children.length ? (
          <div
            aria-hidden={!expanded}
            className="media-folder-children"
            data-expanded={expanded || undefined}
          >
            <div>
              <FolderBranch
                activeFolderId={activeFolderId}
                collapsed={collapsed}
                depth={depth + 1}
                expandedIds={expandedIds}
                folders={folders}
                onCollapsedOpen={onCollapsedOpen}
                onSelect={onSelect}
                onToggle={onToggle}
                parentId={folder.id}
              />
            </div>
          </div>
        ) : null}
      </div>
    );
  });
}

function FolderFlyoutBranch({
  activeFolderId,
  depth,
  folders,
  onSelect,
  parentId
}: Readonly<{
  activeFolderId: string;
  depth: number;
  folders: MediaFolder[];
  onSelect: (folderId: string) => void;
  parentId: string;
}>) {
  const i18n = useAdminI18n();
  return folderChildren(folders, parentId).map((folder) => {
    const active = folder.id === activeFolderId;
    return (
      <div className="media-folder-flyout__branch" key={folder.id}>
        <button
          aria-current={active ? "page" : undefined}
          onClick={() => onSelect(folder.id)}
          style={{ paddingInlineStart: `${10 + depth * 16}px` }}
          type="button"
        >
          {active ? (
            <FolderOpen aria-hidden="true" size={17} />
          ) : (
            <Folder aria-hidden="true" size={17} />
          )}
          <span>{folder.name}</span>
          <small>{i18n.number(folder._count?.mediaFiles ?? 0)}</small>
        </button>
        <FolderFlyoutBranch
          activeFolderId={activeFolderId}
          depth={depth + 1}
          folders={folders}
          onSelect={onSelect}
          parentId={folder.id}
        />
      </div>
    );
  });
}

/** Collapsed panels display descendants in a portal anchored to the selected row. */
export function FolderFlyout({
  activeFolderId,
  folders,
  onClose,
  onSelect,
  state
}: Readonly<{
  activeFolderId: string;
  folders: MediaFolder[];
  onClose: () => void;
  onSelect: (folderId: string) => void;
  state: FolderFlyoutState | null;
}>) {
  const { t } = useAdminI18n();
  const flyoutRef = useRef<HTMLDivElement>(null);
  const root = folders.find((folder) => folder.id === state?.folderId) ?? null;

  useEffect(() => {
    if (!state) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && flyoutRef.current?.contains(event.target)) return;
      onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose, state]);

  if (!state || !root || typeof document === "undefined") return null;

  return createPortal(
    <div
      aria-label={`${root.name} — ${t("media.folders.navigation")}`}
      className="media-folder-flyout"
      ref={flyoutRef}
      role="navigation"
      style={{ left: state.left, top: state.top }}
    >
      <div className="media-folder-flyout__heading">{root.name}</div>
      <div className="media-folder-flyout__list">
        <FolderFlyoutBranch
          activeFolderId={activeFolderId}
          depth={0}
          folders={folders}
          onSelect={(folderId) => {
            onSelect(folderId);
            onClose();
          }}
          parentId={root.id}
        />
      </div>
    </div>,
    document.body
  );
}
