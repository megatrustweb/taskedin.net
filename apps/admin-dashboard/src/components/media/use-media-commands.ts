import { useEffect, useState } from "react";
import { folderChildren } from "../../lib/media-folders";
import type { MediaFile, MediaFolder, MediaUsage } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useSnackbar } from "../snackbar-provider";
import type { MediaListing } from "./use-media-listing";

type FolderDialogState =
  | { mode: "create"; parentId: string | null }
  | { mode: "rename"; target: MediaFolder };
type FolderDeleteMode = "MOVE_CONTENTS" | "DELETE_CONTENTS";
export type MediaCommands = ReturnType<typeof useMediaCommands>;

/** Mutations refresh the listing after the server confirms completion. */
export function useMediaCommands(
  { folder, folders, setError, selectFolder, reload, setSelectedIds }: MediaListing,
  onDeleted: (items: MediaFile[]) => void
) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { notify } = useSnackbar();
  const [deleteItems, setDeleteItems] = useState<MediaFile[]>([]);
  const [deleteUsages, setDeleteUsages] = useState<MediaUsage[]>([]);
  const [isUsageLoading, setIsUsageLoading] = useState(false);
  const [moveItems, setMoveItems] = useState<MediaFile[]>([]);
  const [moveFolderId, setMoveFolderId] = useState("");
  const [folderDialog, setFolderDialog] = useState<FolderDialogState | null>(null);
  const [folderName, setFolderName] = useState("");
  const [movingFolder, setMovingFolder] = useState<MediaFolder | null>(null);
  const [folderDestinationId, setFolderDestinationId] = useState("");
  const [deletingFolder, setDeletingFolder] = useState<MediaFolder | null>(null);
  const [deleteFolderMode, setDeleteFolderMode] = useState<FolderDeleteMode>("MOVE_CONTENTS");
  const [deleteFolderDestinationId, setDeleteFolderDestinationId] = useState("");
  const [isWorking, setIsWorking] = useState(false);

  const deletingFolderHasContents = Boolean(
    deletingFolder &&
    ((deletingFolder._count?.mediaFiles ?? 0) > 0 ||
      folderChildren(folders, deletingFolder.id).length > 0)
  );

  // One entity can reference several files in the same deletion request.
  useEffect(() => {
    if (!deleteItems.length) {
      setDeleteUsages([]);
      return;
    }
    let active = true;
    setIsUsageLoading(true);
    void Promise.all(deleteItems.map((item) => api.mediaUsages(item.id)))
      .then((responses) => {
        if (!active) return;
        const unique = new Map<string, MediaUsage>();
        for (const usage of responses.flatMap((response) => response.items)) {
          unique.set(`${usage.type}:${usage.id}`, usage);
        }
        setDeleteUsages([...unique.values()]);
      })
      .catch(() => {
        if (active) setDeleteUsages([]);
      })
      .finally(() => {
        if (active) setIsUsageLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, deleteItems]);

  function openMediaMove(nextItems: MediaFile[]) {
    setMoveItems(nextItems);
    setMoveFolderId(nextItems.length === 1 ? (nextItems[0]?.folderId ?? "") : "");
  }

  async function permanentlyDelete() {
    if (!deleteItems.length) return;
    setIsWorking(true);
    setError(null);
    try {
      if (deleteItems.length === 1) await api.deleteMediaPermanently(deleteItems[0]!.id);
      else {
        await api.bulkMediaAction({
          action: "DELETE_PERMANENT",
          ids: deleteItems.map((item) => item.id)
        });
      }
      setSelectedIds(new Set());
      onDeleted(deleteItems);
      setDeleteItems([]);
      reload();
      notify({
        title: t("media.feedback.deleted"),
        message: t("media.feedback.deletedFiles"),
        tone: "success"
      });
    } catch (deleteError) {
      setError(localizeAdminError(deleteError, i18n, "media.errors.delete"));
    } finally {
      setIsWorking(false);
    }
  }

  async function moveMedia() {
    if (!moveItems.length) return;
    setIsWorking(true);
    setError(null);
    try {
      await api.bulkMediaAction({
        action: "MOVE",
        ids: moveItems.map((item) => item.id),
        folderId: moveFolderId || null
      });
      setSelectedIds(new Set());
      setMoveItems([]);
      reload();
      notify({
        title: t("media.feedback.moved"),
        message: t("media.feedback.movedFiles"),
        tone: "success"
      });
    } catch (moveError) {
      setError(localizeAdminError(moveError, i18n, "media.errors.move"));
    } finally {
      setIsWorking(false);
    }
  }

  async function saveFolder() {
    if (!folderName.trim() || !folderDialog) return;
    setIsWorking(true);
    setError(null);
    try {
      if (folderDialog.mode === "rename") {
        await api.updateMediaFolder(folderDialog.target.id, { name: folderName.trim() });
      } else {
        await api.createMediaFolder({
          name: folderName.trim(),
          parentId: folderDialog.parentId ?? undefined
        });
      }
      setFolderDialog(null);
      setFolderName("");
      reload();
      notify({
        title: t(
          folderDialog.mode === "rename"
            ? "media.folders.feedback.renamed"
            : "media.folders.feedback.created"
        ),
        tone: "success"
      });
    } catch (folderError) {
      setError(localizeAdminError(folderError, i18n, "media.errors.folderAction"));
    } finally {
      setIsWorking(false);
    }
  }

  async function moveFolder() {
    if (!movingFolder) return;
    setIsWorking(true);
    setError(null);
    try {
      await api.updateMediaFolder(movingFolder.id, { parentId: folderDestinationId || null });
      setMovingFolder(null);
      reload();
      notify({ title: t("media.folders.feedback.moved"), tone: "success" });
    } catch (folderError) {
      setError(localizeAdminError(folderError, i18n, "media.errors.folderAction"));
    } finally {
      setIsWorking(false);
    }
  }

  async function deleteFolder() {
    if (!deletingFolder) return;
    setIsWorking(true);
    setError(null);
    try {
      const effectiveMode = deletingFolderHasContents ? deleteFolderMode : "MOVE_CONTENTS";
      await api.deleteMediaFolder(deletingFolder.id, {
        mode: effectiveMode,
        destinationFolderId:
          effectiveMode === "MOVE_CONTENTS" ? deleteFolderDestinationId || null : undefined
      });
      if (folder === deletingFolder.id) {
        selectFolder(
          effectiveMode === "MOVE_CONTENTS" ? deleteFolderDestinationId || "root" : "root"
        );
      }
      setDeletingFolder(null);
      setDeleteFolderMode("MOVE_CONTENTS");
      setDeleteFolderDestinationId("");
      reload();
      notify({
        title: t("media.folders.feedback.deleted"),
        message:
          effectiveMode === "DELETE_CONTENTS"
            ? t("media.folders.feedback.deletedAll")
            : t("media.folders.feedback.preserved"),
        tone: "success"
      });
    } catch (folderError) {
      setError(localizeAdminError(folderError, i18n, "media.errors.folderAction"));
    } finally {
      setIsWorking(false);
    }
  }

  return {
    isWorking,
    files: {
      deleteItems,
      setDeleteItems,
      deleteUsages,
      isUsageLoading,
      moveItems,
      setMoveItems,
      moveFolderId,
      setMoveFolderId,
      openMediaMove,
      permanentlyDelete,
      moveMedia
    },
    folders: {
      folderDialog,
      setFolderDialog,
      folderName,
      setFolderName,
      movingFolder,
      setMovingFolder,
      folderDestinationId,
      setFolderDestinationId,
      deletingFolder,
      setDeletingFolder,
      deleteFolderMode,
      setDeleteFolderMode,
      deleteFolderDestinationId,
      setDeleteFolderDestinationId,
      deletingFolderHasContents,
      saveFolder,
      moveFolder,
      deleteFolder
    }
  };
}
