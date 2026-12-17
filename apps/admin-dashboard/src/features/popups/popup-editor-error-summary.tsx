import Link from "next/link";
import type { RefObject } from "react";

import { EditorErrorSummary } from "../editor-safety/editor-error-summary";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizedPopupName } from "./popup-localization";
import type { PopupEditorFailure, PopupEditorIssue } from "./popup-editor-errors";
import type { PopupTargetConflict } from "./types";

export function PopupEditorErrorSummary({
  conflicts,
  failure,
  onIssue,
  summaryRef
}: Readonly<{
  conflicts: PopupTargetConflict[];
  failure: PopupEditorFailure;
  onIssue: (issue: PopupEditorIssue) => void;
  summaryRef?: RefObject<HTMLDivElement | null>;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  return (
    <EditorErrorSummary
      failure={failure}
      onIssue={(issue) => onIssue(issue as PopupEditorIssue)}
      summaryRef={summaryRef}
    >
      {conflicts.length ? (
        <div>
          <strong>{t("popups.editor.conflictingCampaigns")}</strong>
          <ul>
            {conflicts.map((conflict) => (
              <li key={conflict.campaignId}>
                <Link href={`/popups/${conflict.campaignId}`}>
                  {localizedPopupName(locale, conflict, t("common.values.unavailable"))}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </EditorErrorSummary>
  );
}
