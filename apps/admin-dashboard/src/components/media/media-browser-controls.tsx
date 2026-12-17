import {
  ChevronRight,
  Folder,
  FolderOpen,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Trash2
} from "lucide-react";
import { mediaFolderPath } from "../../lib/media-folders";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";
import { GlobalTooltip } from "../global-tooltip";
import { FolderBranch, FolderFlyout } from "./media-folder-tree";
import type { MediaListing } from "./use-media-listing";
import type { MediaCommands } from "./use-media-commands";

interface FolderControlsProps {
  listing: MediaListing;
  commands: MediaCommands["folders"];
  canWrite: boolean;
}

/** The sidebar remains available for navigation in read-only mode. */
export function FolderSidebar({ listing, commands, canWrite }: FolderControlsProps) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const {
    foldersCollapsed,
    toggleFoldersCollapsed,
    folder,
    setFolderFlyout,
    selectFolder,
    unfiledCount,
    expandedFolderIds,
    folders,
    openFolderFlyout,
    setExpandedFolderIds,
    folderFlyout
  } = listing;
  const { setFolderName, setFolderDialog } = commands;
  return (
    <>
      <aside className="media-folder-sidebar" data-collapsed={foldersCollapsed || undefined}>
        <div className="media-folder-sidebar__header">
          <TableIconButton
            aria-expanded={!foldersCollapsed}
            icon={
              foldersCollapsed ? (
                <PanelLeftOpen aria-hidden="true" size={17} />
              ) : (
                <PanelLeftClose aria-hidden="true" size={17} />
              )
            }
            label={t(
              foldersCollapsed ? "media.folders.expandPanel" : "media.folders.collapsePanel"
            )}
            onClick={toggleFoldersCollapsed}
          />
          <div className="media-folder-sidebar__title">
            <strong>{t("media.folders.title")}</strong>
            <span>{t("media.folders.organize")}</span>
          </div>
          <div className="media-folder-sidebar__header-actions">
            {canWrite ? (
              <TableIconButton
                icon={<Plus aria-hidden="true" size={17} />}
                label={t("media.folders.createRoot")}
                onClick={() => {
                  setFolderName("");
                  setFolderDialog({ mode: "create", parentId: null });
                }}
              />
            ) : null}
          </div>
        </div>
        <nav aria-label={t("media.folders.navigation")} className="media-folder-tree">
          <GlobalTooltip
            content={t("media.folders.all")}
            disabled={!foldersCollapsed}
            placement="right"
          >
            <button
              aria-current={folder === "all" ? "page" : undefined}
              aria-label={foldersCollapsed ? t("media.folders.all") : undefined}
              className="media-folder-link"
              onClick={() => {
                setFolderFlyout(null);
                selectFolder("all");
              }}
              type="button"
            >
              <FolderOpen aria-hidden="true" size={17} />
              <span>{t("media.folders.all")}</span>
            </button>
          </GlobalTooltip>
          <GlobalTooltip
            content={`${t("media.folders.unfiled")} (${i18n.number(unfiledCount)})`}
            disabled={!foldersCollapsed}
            placement="right"
          >
            <button
              aria-current={folder === "root" ? "page" : undefined}
              aria-label={
                foldersCollapsed
                  ? `${t("media.folders.unfiled")}, ${i18n.plural("media.upload.fileCount", unfiledCount)}`
                  : undefined
              }
              className="media-folder-link"
              onClick={() => {
                setFolderFlyout(null);
                selectFolder("root");
              }}
              type="button"
            >
              {folder === "root" ? (
                <FolderOpen aria-hidden="true" size={17} />
              ) : (
                <Folder aria-hidden="true" size={17} />
              )}
              <span>{t("media.folders.unfiled")}</span>
              <small>{i18n.number(unfiledCount)}</small>
            </button>
          </GlobalTooltip>
          <FolderBranch
            activeFolderId={folder}
            collapsed={foldersCollapsed}
            depth={0}
            expandedIds={expandedFolderIds}
            folders={folders}
            onCollapsedOpen={openFolderFlyout}
            onSelect={selectFolder}
            onToggle={(folderId) =>
              setExpandedFolderIds((current) => {
                const next = new Set(current);
                if (next.has(folderId)) next.delete(folderId);
                else next.add(folderId);
                return next;
              })
            }
            parentId={null}
          />
        </nav>
      </aside>

      <FolderFlyout
        activeFolderId={folder}
        folders={folders}
        onClose={() => setFolderFlyout(null)}
        onSelect={selectFolder}
        state={folderFlyout}
      />
    </>
  );
}

export function MediaResultsHeading({ listing, commands, canWrite }: FolderControlsProps) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { folders, activeFolder, folder, pagination } = listing;
  const {
    setFolderName,
    setFolderDialog,
    setMovingFolder,
    setFolderDestinationId,
    setDeletingFolder,
    setDeleteFolderMode,
    setDeleteFolderDestinationId
  } = commands;
  const resultPath = activeFolder
    ? mediaFolderPath(folders, activeFolder.id, {
        root: t("media.folders.root"),
        unfiled: t("media.folders.unfiled")
      })
    : folder === "root"
      ? `${t("media.folders.root")} / ${t("media.folders.unfiled")}`
      : `${t("media.folders.root")} / ${t("media.folders.all")}`;
  return (
    <div className="media-results-heading">
      <div>
        <div aria-label={t("media.folders.current")} className="media-folder-breadcrumb">
          {resultPath.split(" / ").map((part, index, parts) => (
            <span key={`${part}-${index}`}>
              {index ? <ChevronRight aria-hidden="true" size={12} /> : null}
              <span aria-current={index === parts.length - 1 ? "page" : undefined}>{part}</span>
            </span>
          ))}
        </div>
        <h2>
          {activeFolder?.name ??
            (folder === "root" ? t("media.folders.unfiled") : t("media.folders.all"))}
        </h2>
      </div>
      <div className="media-results-heading__side">
        <p>{i18n.plural("media.results.count", pagination.totalItems)}</p>
        {activeFolder && canWrite ? (
          <div className="media-results-heading__actions">
            <TableIconButton
              icon={<Plus aria-hidden="true" size={16} />}
              label={t("media.folders.createChild", { name: activeFolder.name })}
              onClick={() => {
                setFolderName("");
                setFolderDialog({ mode: "create", parentId: activeFolder.id });
              }}
            />
            <TableIconButton
              icon={<Pencil aria-hidden="true" size={16} />}
              label={t("media.folders.rename", { name: activeFolder.name })}
              onClick={() => {
                setFolderName(activeFolder.name);
                setFolderDialog({ mode: "rename", target: activeFolder });
              }}
            />
            <TableIconButton
              icon={<Move aria-hidden="true" size={16} />}
              label={t("media.folders.move", { name: activeFolder.name })}
              onClick={() => {
                setMovingFolder(activeFolder);
                setFolderDestinationId(activeFolder.parentId ?? "");
              }}
            />
            <TableIconButton
              icon={<Trash2 aria-hidden="true" size={16} />}
              label={t("media.folders.delete", { name: activeFolder.name })}
              onClick={() => {
                setDeletingFolder(activeFolder);
                setDeleteFolderMode("MOVE_CONTENTS");
                setDeleteFolderDestinationId(activeFolder.parentId ?? "");
              }}
              tone="danger"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
