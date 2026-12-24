import { X } from "lucide-react";
import { useState } from "react";
import { LocalizedAdminMessage } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { EditorIconButton } from "./section-list";
import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { localizedBlockName } from "../page-builder-localization";
import type { CompositionEditorProps, SectionEditorSubject } from "./types";

export function CompositionNotices({
  defaultNotice,
  dismissibleNotice,
  error
}: Readonly<
  Pick<CompositionEditorProps, "defaultNotice" | "dismissibleNotice"> & { error: string | null }
>) {
  const { t } = useOptionalAdminI18n();
  const [noticeVisible, setNoticeVisible] = useState(true);
  return (
    <>
      {" "}
      {defaultNotice && noticeVisible ? (
        <div
          aria-label={t("pageBuilder.composition.defaultNoticeLabel")}
          className="notice composition-default-notice"
          role="status"
        >
          <span>{defaultNotice}</span>
          {dismissibleNotice ? (
            <EditorIconButton
              icon={<X aria-hidden size={17} />}
              label={t("pageBuilder.actions.dismissNotice")}
              onClick={() => setNoticeVisible(false)}
            />
          ) : null}
        </div>
      ) : null}
      {error ? (
        <div className="notice">
          <LocalizedAdminMessage message={error} />
        </div>
      ) : null}
    </>
  );
}

export function SectionDeleteDialog({
  section,
  staged,
  ...actions
}: Readonly<{
  section: SectionEditorSubject;
  staged: boolean;
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  return (
    <ConfirmationDialog
      {...actions}
      confirmLabel={t("pageBuilder.actions.deleteSection")}
      description={t(
        staged
          ? "pageBuilder.composition.delete.draft"
          : "pageBuilder.composition.delete.description"
      )}
      title={t("pageBuilder.composition.delete.title", {
        name: localizedBlockName(section, locale)
      })}
    />
  );
}
