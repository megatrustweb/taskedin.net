import Link from "next/link";
import { Move, Trash2 } from "lucide-react";
import { mediaFolderOptions, mediaFolderPath } from "../../lib/media-folders";
import { mediaUsageTypeLabelKey } from "../../lib/media-picker";
import type { MediaFolder } from "../../lib/types";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { BidiIsolate } from "../bidi-isolate";
import { Button, Field, SelectInput } from "../ui";
import { MediaDialog } from "./media-dialog";
import type { MediaCommands } from "./use-media-commands";

/** Confirm permanent deletion with a list of affected entries, or move the selected files. */
export function MediaFileDialogs({
  commands,
  folders
}: {
  commands: MediaCommands;
  folders: MediaFolder[];
}) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { isWorking, files } = commands;
  const {
    deleteItems,
    setDeleteItems,
    deleteUsages,
    isUsageLoading,
    permanentlyDelete,
    moveItems,
    setMoveItems,
    moveFolderId,
    setMoveFolderId,
    moveMedia
  } = files;
  return (
    <>
      <MediaDialog
        description={t("media.delete.description")}
        onClose={() => setDeleteItems([])}
        open={deleteItems.length > 0}
        size="medium"
        title={t("media.delete.title")}
      >
        <div className="media-confirm-dialog">
          {isUsageLoading ? <p>{t("media.delete.checkingUsage")}</p> : null}
          {!isUsageLoading && deleteUsages.length ? (
            <div className="media-usage-warning">
              <strong>{i18n.plural("media.usage.count", deleteUsages.length)}</strong>
              <p>{t("media.delete.usageWarning")}</p>
              <ul>
                {deleteUsages.map((usage) => (
                  <li key={`${usage.type}-${usage.id}`}>
                    <Link href={usage.href} target="_blank">
                      <span>
                        <BidiIsolate kind="authored">{usage.label}</BidiIsolate>
                      </span>
                      <small>
                        {mediaUsageTypeLabelKey(usage.type) ? (
                          t(mediaUsageTypeLabelKey(usage.type)!)
                        ) : (
                          <BidiIsolate kind="technical">{usage.type}</BidiIsolate>
                        )}
                      </small>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : !isUsageLoading ? (
            <p>{t("media.delete.noUsage")}</p>
          ) : null}
          <div className="actions">
            <Button
              disabled={isWorking || isUsageLoading}
              onClick={() => void permanentlyDelete()}
              type="button"
              variant="danger"
            >
              <Trash2 aria-hidden="true" size={17} />
              {isWorking ? t("media.delete.deleting") : t("media.actions.delete")}
            </Button>
            <Button onClick={() => setDeleteItems([])} type="button" variant="secondary">
              {t("media.actions.cancel")}
            </Button>
          </div>
        </div>
      </MediaDialog>

      <MediaDialog
        description={t("media.move.description")}
        onClose={() => setMoveItems([])}
        open={moveItems.length > 0}
        size="medium"
        title={t("media.move.title")}
      >
        <div className="media-confirm-dialog">
          <Field label={t("media.upload.destination")}>
            <SelectInput
              onChange={(event) => setMoveFolderId(event.target.value)}
              value={moveFolderId}
            >
              <option value="">
                {mediaFolderPath(folders, null, {
                  root: t("media.folders.root"),
                  unfiled: t("media.folders.unfiled")
                })}
              </option>
              {mediaFolderOptions(folders).map((option) => (
                <option key={option.folder.id} value={option.folder.id}>
                  {option.label}
                </option>
              ))}
            </SelectInput>
          </Field>
          <p className="media-dialog-path">
            {t("media.folders.destination", {
              path: mediaFolderPath(folders, moveFolderId || null, {
                root: t("media.folders.root"),
                unfiled: t("media.folders.unfiled")
              })
            })}
          </p>
          <div className="actions">
            <Button disabled={isWorking} onClick={() => void moveMedia()} type="button">
              <Move aria-hidden="true" size={17} />
              {isWorking ? t("media.move.moving") : t("media.move.files")}
            </Button>
            <Button onClick={() => setMoveItems([])} type="button" variant="secondary">
              {t("media.actions.cancel")}
            </Button>
          </div>
        </div>
      </MediaDialog>
    </>
  );
}
