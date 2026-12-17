import { ApiClientError } from "../../lib/api-client";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import type { AdminTranslator } from "../../i18n/translator";
import { mapPopupValidationIssues } from "./popup-editor-issue-map";
import type { PopupEditorFailure } from "./popup-editor-issue-types";
import type { PopupTargetConflict } from "./types";

export { mapPopupValidationIssues } from "./popup-editor-issue-map";
export type {
  PopupEditorFailure,
  PopupEditorIssue,
  PopupEditorSection
} from "./popup-editor-issue-types";

export function readPopupEditorFailure(
  reason: unknown,
  operation: string,
  translator?: AdminTranslator
): PopupEditorFailure {
  const title = operationTitle(operation, translator);
  if (isRecord(reason) && Array.isArray(reason.issues)) {
    const issues = mapPopupValidationIssues(reason.issues, translator);
    if (issues.length) {
      return {
        title,
        message: message(
          translator,
          "popups.failure.reviewFields",
          "Review the highlighted fields and try again."
        ),
        issues
      };
    }
  }
  if (reason instanceof ApiClientError && isRecord(reason.body)) {
    if (reason.body.code === "POPUP_TARGET_CONFLICT") {
      return {
        title,
        message: message(
          translator,
          "popups.failure.targetConflict",
          "Another active popup already targets this Page scope."
        ),
        issues: [
          {
            code: "POPUP_TARGET_CONFLICT",
            fieldPath: "targetPageIds",
            panel: "global",
            section: "global",
            fieldId: "popup-target-pages",
            label: message(translator, "popups.target.selected", "Selected Pages"),
            message: message(
              translator,
              "popups.failure.resolveConflict",
              "Review the overlapping campaigns and try again."
            )
          }
        ]
      };
    }
    const issues = Array.isArray(reason.body.issues)
      ? mapPopupValidationIssues(reason.body.issues, translator)
      : [];
    if (issues.length) {
      return {
        title,
        message: message(
          translator,
          "popups.failure.reviewFields",
          "Review the highlighted fields and try again."
        ),
        issues
      };
    }
    if (reason.status === 409) {
      return {
        title,
        message: message(
          translator,
          "popups.failure.serverChanged",
          "The popup changed on the server. Refresh it and try again."
        ),
        issues: []
      };
    }
    return {
      title,
      message: message(
        translator,
        "popups.failure.serverAction",
        "The server could not complete this action. Try again."
      ),
      issues: []
    };
  }
  if (reason instanceof TypeError) {
    return {
      title,
      message: message(
        translator,
        "popups.failure.network",
        "We couldn’t reach the server. Check your connection and try again."
      ),
      issues: []
    };
  }
  if (reason instanceof Error && /destination/i.test(reason.message)) {
    return {
      title,
      message: message(
        translator,
        "popups.failure.destination",
        "Review the primary action destination and try again."
      ),
      issues: [
        {
          code: "INVALID_DESTINATION",
          fieldPath: "config.destination",
          panel: "action",
          section: "action",
          fieldId: "popup-cta-destination",
          label: "CTA destination",
          message: reason.message
        }
      ]
    };
  }
  return {
    title,
    message: message(translator, "popups.failure.generic", "Something went wrong. Try again."),
    issues: []
  };
}

export function readPopupTargetConflicts(reason: unknown): PopupTargetConflict[] {
  if (!(reason instanceof ApiClientError) || !isRecord(reason.body)) return [];
  if (reason.body.code !== "POPUP_TARGET_CONFLICT" || !Array.isArray(reason.body.conflicts))
    return [];

  return reason.body.conflicts.flatMap((conflict) => {
    if (
      !isRecord(conflict) ||
      typeof conflict.campaignId !== "string" ||
      typeof conflict.nameAr !== "string" ||
      typeof conflict.nameEn !== "string"
    ) {
      return [];
    }
    const overlappingPageIds = Array.isArray(conflict.overlappingPageIds)
      ? conflict.overlappingPageIds.filter((id): id is string => typeof id === "string")
      : undefined;
    return [
      {
        campaignId: conflict.campaignId,
        nameAr: conflict.nameAr,
        nameEn: conflict.nameEn,
        ...(overlappingPageIds ? { overlappingPageIds } : {})
      }
    ];
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function operationTitle(operation: string, translator?: AdminTranslator): string {
  const keys: Record<string, AdminMessageKey> = {
    activate: "popups.failure.title.activate",
    archive: "popups.failure.title.archive",
    create: "popups.failure.title.create",
    deactivate: "popups.failure.title.deactivate",
    delete: "popups.failure.title.delete",
    duplicate: "popups.failure.title.duplicate",
    reset: "popups.failure.title.reset",
    save: "popups.failure.title.save",
    update: "popups.failure.title.save"
  };
  if (translator) return translator.t(keys[operation] ?? "popups.failure.title.update");
  const verb: Record<string, string> = {
    activate: "activated",
    archive: "archived",
    create: "created",
    deactivate: "deactivated",
    delete: "deleted",
    duplicate: "duplicated",
    reset: "reset",
    save: "saved",
    update: "saved"
  };
  return `Popup was not ${verb[operation] ?? "updated"}`;
}

function message(
  translator: AdminTranslator | undefined,
  key: AdminMessageKey,
  fallback: string
): string {
  return translator ? translator.t(key) : fallback;
}
