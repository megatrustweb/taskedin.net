import { useId } from "react";
import { SearchableSelect } from "../../../components/searchable-select";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import {
  canRemoveAssigned,
  type DeletionChoice,
  type DeletionReview,
  type Replacement
} from "./model";
import { UsageList } from "./usage-list";
import styles from "./deletion.module.css";

export function DeletionOptions({
  review,
  choice,
  options,
  canBrowse,
  busy,
  onChange
}: Readonly<{
  review: DeletionReview;
  choice: DeletionChoice;
  options: Replacement[];
  canBrowse: boolean;
  busy: boolean;
  onChange: (choice: DeletionChoice) => void;
}>) {
  const { t, number } = useOptionalAdminI18n();
  const group = useId();
  const { assigned, blockers, cascadeBlockers, canDelete, kind } = review;
  const blocked = blockers.length > 0 || !canDelete;
  const showChoices = kind !== "page" && assigned.length > 0 && !blocked;
  const count = number(assigned.length + blockers.length);
  const linked = number(assigned.length);
  const acknowledge =
    !blocked &&
    (!showChoices ||
      choice.mode === "unassign" ||
      choice.mode === "cascade" ||
      (choice.mode === "move" && choice.targetId));
  const tag = kind === "blogTag";
  return (
    <div className={styles.content}>
      {assigned.length + blockers.length > 0 ? (
        <strong>
          {assigned.length + blockers.length === 1
            ? t("pageBuilder.deletion.usedOnce")
            : t("pageBuilder.deletion.used", { count })}
        </strong>
      ) : null}
      {blocked ? (
        <div className={styles.warning} role="status">
          {t(!canDelete ? "pageBuilder.deletion.permission" : "pageBuilder.deletion.blocked")}
        </div>
      ) : null}
      <UsageList
        destinations={blockers}
        canBrowse={canBrowse}
        title={t("pageBuilder.deletion.references")}
      />
      <UsageList
        destinations={assigned}
        canBrowse={canBrowse}
        title={t(
          kind === "featureCategory"
            ? "content.taxonomy.linkedFeatures"
            : "content.taxonomy.linkedPosts",
          { count: linked }
        )}
      />
      {showChoices ? (
        <fieldset disabled={busy} className={styles.modes}>
          <legend>{t("pageBuilder.deletion.resolve")}</legend>
          {(["move", "unassign", "cascade"] as const).map((mode) => {
            const disabled =
              (mode === "move" && !options.length) ||
              (mode === "cascade" && !canRemoveAssigned(review));
            const help =
              mode === "move"
                ? disabled
                  ? "noTarget"
                  : tag
                    ? "moveTag"
                    : "moveCategory"
                : mode === "unassign"
                  ? tag
                    ? "detachTag"
                    : "detachCategory"
                  : disabled
                    ? cascadeBlockers.length
                      ? "cascadeBlocked"
                      : "cascadeRole"
                    : tag
                      ? "deleteTagged"
                      : "deleteAssigned";
            return (
              <div
                className={styles.option}
                data-selected={choice.mode === mode}
                data-disabled={disabled}
                key={mode}
              >
                <label>
                  <input
                    type="radio"
                    name={group}
                    checked={choice.mode === mode}
                    disabled={disabled}
                    onChange={() => onChange({ mode })}
                  />
                  <span>
                    <strong>{t(`pageBuilder.deletion.${mode}`)}</strong>
                    <small>{t(`pageBuilder.deletion.${help}`)}</small>
                  </span>
                </label>
                {choice.mode === mode && mode === "move" ? (
                  <div className={styles.replacement}>
                    <SearchableSelect
                      label={t(
                        tag ? "pageBuilder.deletion.newTag" : "pageBuilder.deletion.newCategory"
                      )}
                      placeholder={t("pageBuilder.deletion.select")}
                      options={options}
                      value={choice.targetId ?? ""}
                      disabled={busy}
                      onChange={(targetId) => onChange({ mode, targetId })}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </fieldset>
      ) : null}
      {showChoices ? (
        <UsageList
          destinations={cascadeBlockers}
          title={t("pageBuilder.deletion.cascadeReferences")}
          canBrowse={canBrowse}
        />
      ) : null}
      {acknowledge ? (
        <label className={styles.confirm}>
          <input
            type="checkbox"
            disabled={busy}
            checked={Boolean(choice.acknowledged)}
            onChange={(event) => onChange({ ...choice, acknowledged: event.target.checked })}
          />
          <span>
            {choice.mode === "cascade"
              ? t("pageBuilder.deletion.confirmCascade", { count: linked })
              : t("pageBuilder.deletion.irreversible")}
          </span>
        </label>
      ) : null}
    </div>
  );
}
