import Link from "next/link";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizedPopupName } from "./popup-localization";
import type { PopupTargetConflict } from "./types";

export function PopupOverlapNotice({
  error,
  conflicts
}: Readonly<{ error?: string | null; conflicts: PopupTargetConflict[] }>) {
  const { locale, number, t } = useOptionalAdminI18n();
  if (error)
    return (
      <div className="notice" role="status">
        {error}
      </div>
    );
  if (!conflicts.length) return null;
  return (
    <div className="notice" role="status">
      <strong>{t("popups.target.resolveConflicts")}</strong>
      <ul>
        {conflicts.map((item) => (
          <li key={item.campaignId}>
            <Link href={"/popups/" + encodeURIComponent(item.campaignId)}>
              {localizedPopupName(locale, item, t("common.values.unavailable"))}
            </Link>
            {" — "}
            {item.overlappingPageIds?.length
              ? t("popups.target.overlapCount", { count: number(item.overlappingPageIds.length) })
              : t("popups.target.allPagesConflictLabel")}
          </li>
        ))}
      </ul>
    </div>
  );
}
