import { localizeAdminError } from "../../../i18n/admin-errors";
import type { AdminTranslator } from "../../../i18n/translator";
import type { AdminEditorFailure } from "../../editor-safety/editor-issues";
import { mapCompositionFailure } from "../composition-editor/composition-issues";
import type { SectionEditorSubject } from "../composition-editor/types";

export function mapBlockEditorFailure(
  error: unknown,
  section: SectionEditorSubject,
  translator: AdminTranslator
): AdminEditorFailure {
  const compositionFailure = mapCompositionFailure(error, section, translator);
  return {
    title: translator.t("pageBuilder.blocks.defaults.saveErrorTitle"),
    message:
      compositionFailure.issues.length > 0
        ? translator.t("pageBuilder.blocks.defaults.validation.review")
        : localizeAdminError(error, translator, "pageBuilder.blocks.defaults.saveError"),
    issues: compositionFailure.issues
  };
}
