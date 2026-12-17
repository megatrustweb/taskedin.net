import { Move, Trash2 } from "lucide-react";
import { mediaFolderOptions, mediaFolderPath } from "../../lib/media-folders";
import type { MediaFolder } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { Button, Field, SelectInput, TextInput } from "../ui";
import { MediaDialog } from "./media-dialog";
import type { MediaCommands } from "./use-media-commands";

/** The default delete mode moves children. Removing an entire subtree needs an explicit choice. */
export function MediaFolderDialogs({
  commands,
  folders
}: {
  commands: MediaCommands;
  folders: MediaFolder[];
}) {
  const { t } = useAdminI18n();
  const { isWorking } = commands;
  const {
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
  } = commands.folders;
  const creationParentId = folderDialog?.mode === "create" ? folderDialog.parentId : null;

  function cancelDeletion() {
    setDeletingFolder(null);
    setDeleteFolderMode("MOVE_CONTENTS");
    setDeleteFolderDestinationId("");
  }

  return (
    <>
      <MediaDialog
        onClose={() => setFolderDialog(null)}
        open={Boolean(folderDialog)}
        size="medium"
        title={
          folderDialog?.mode === "rename"
            ? t("media.folders.renameTitle")
            : t("media.folders.create")
        }
      >
        <div className="media-confirm-dialog">
          {folderDialog?.mode === "create" ? (
            <p className="media-dialog-path">
              {t("media.folders.createIn", {
                path: creationParentId
                  ? mediaFolderPath(folders, creationParentId, {
                      root: t("media.folders.root"),
                      unfiled: t("media.folders.unfiled")
                    })
                  : t("media.folders.rootLevel")
              })}
            </p>
          ) : null}
          <Field label={t("media.folders.folderName")}>
            <TextInput
              autoFocus
              data-dialog-autofocus=""
              maxLength={80}
              onChange={(event) => setFolderName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void saveFolder();
              }}
              value={folderName}
            />
          </Field>
          <div className="actions">
            <Button
              disabled={isWorking || !folderName.trim()}
              onClick={() => void saveFolder()}
              type="button"
            >
              {folderDialog?.mode === "rename"
                ? t("media.folders.save")
                : t("media.folders.create")}
            </Button>
            <Button onClick={() => setFolderDialog(null)} type="button" variant="secondary">
              {t("media.actions.cancel")}
            </Button>
          </div>
        </div>
      </MediaDialog>

      <MediaDialog
        description={t("media.folders.moveDescription")}
        onClose={() => setMovingFolder(null)}
        open={Boolean(movingFolder)}
        size="medium"
        title={t("media.folders.move", { name: movingFolder?.name ?? t("media.folders.title") })}
      >
        <div className="media-confirm-dialog">
          <Field label={t("media.upload.destination")}>
            <SelectInput
              onChange={(event) => setFolderDestinationId(event.target.value)}
              value={folderDestinationId}
            >
              <option value="">{t("media.folders.rootLevel")}</option>
              {mediaFolderOptions(folders, movingFolder?.id).map((option) => (
                <option key={option.folder.id} value={option.folder.id}>
                  {option.label}
                </option>
              ))}
            </SelectInput>
          </Field>
          <p className="media-dialog-path">
            {t("media.folders.destination", {
              path: folderDestinationId
                ? mediaFolderPath(folders, folderDestinationId, {
                    root: t("media.folders.root"),
                    unfiled: t("media.folders.unfiled")
                  })
                : t("media.folders.root")
            })}
          </p>
          <div className="actions">
            <Button disabled={isWorking} onClick={() => void moveFolder()} type="button">
              <Move aria-hidden="true" size={17} />
              {isWorking ? t("media.move.moving") : t("media.folders.moveAction")}
            </Button>
            <Button onClick={() => setMovingFolder(null)} type="button" variant="secondary">
              {t("media.actions.cancel")}
            </Button>
          </div>
        </div>
      </MediaDialog>

      <MediaDialog
        description={
          deletingFolderHasContents
            ? t("media.folders.deleteDescription")
            : t("media.folders.deleteEmptyDescription")
        }
        onClose={cancelDeletion}
        open={Boolean(deletingFolder)}
        size="medium"
        title={t("media.folders.deleteTitle", {
          name: deletingFolder?.name ?? t("media.folders.title")
        })}
      >
        <div className="media-confirm-dialog">
          {deletingFolderHasContents ? (
            <fieldset className="media-folder-delete-options">
              <legend>{t("media.folders.contents")}</legend>
              <label data-selected={deleteFolderMode === "MOVE_CONTENTS" || undefined}>
                <input
                  checked={deleteFolderMode === "MOVE_CONTENTS"}
                  name="delete-folder-mode"
                  onChange={() => setDeleteFolderMode("MOVE_CONTENTS")}
                  type="radio"
                />
                <span>
                  <strong>{t("media.folders.moveContentsTitle")}</strong>
                  <small>{t("media.folders.moveContentsDescription")}</small>
                </span>
              </label>
              <label data-selected={deleteFolderMode === "DELETE_CONTENTS" || undefined}>
                <input
                  checked={deleteFolderMode === "DELETE_CONTENTS"}
                  name="delete-folder-mode"
                  onChange={() => setDeleteFolderMode("DELETE_CONTENTS")}
                  type="radio"
                />
                <span>
                  <strong>{t("media.folders.deleteAllTitle")}</strong>
                  <small>{t("media.folders.deleteAllDescription")}</small>
                </span>
              </label>
            </fieldset>
          ) : (
            <p>{t("media.folders.empty")}</p>
          )}
          {deletingFolderHasContents && deleteFolderMode === "MOVE_CONTENTS" ? (
            <>
              <Field label={t("media.folders.moveTo")}>
                <SelectInput
                  onChange={(event) => setDeleteFolderDestinationId(event.target.value)}
                  value={deleteFolderDestinationId}
                >
                  <option value="">
                    {mediaFolderPath(folders, null, {
                      root: t("media.folders.root"),
                      unfiled: t("media.folders.unfiled")
                    })}
                  </option>
                  {mediaFolderOptions(folders, deletingFolder?.id).map((option) => (
                    <option key={option.folder.id} value={option.folder.id}>
                      {option.label}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <p className="media-dialog-path">
                {t("media.folders.destination", {
                  path: mediaFolderPath(folders, deleteFolderDestinationId || null, {
                    root: t("media.folders.root"),
                    unfiled: t("media.folders.unfiled")
                  })
                })}
              </p>
            </>
          ) : deletingFolderHasContents ? (
            <p className="media-folder-delete-warning">{t("media.folders.deleteWarning")}</p>
          ) : null}
          <div className="actions">
            <Button
              disabled={isWorking}
              onClick={() => void deleteFolder()}
              type="button"
              variant="danger"
            >
              <Trash2 aria-hidden="true" size={17} />
              {isWorking
                ? t("media.delete.deleting")
                : !deletingFolderHasContents
                  ? t("media.folders.deleteAction")
                  : deleteFolderMode === "DELETE_CONTENTS"
                    ? t("media.folders.deleteAllAction")
                    : t("media.folders.moveContents")}
            </Button>
            <Button onClick={cancelDeletion} type="button" variant="secondary">
              {t("media.actions.cancel")}
            </Button>
          </div>
        </div>
      </MediaDialog>
    </>
  );
}
