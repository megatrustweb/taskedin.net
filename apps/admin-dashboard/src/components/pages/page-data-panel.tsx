import { PanelsTopLeft } from "lucide-react";
import type { ReactNode } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { EditorPanel } from "../editor-panel";
import styles from "./page-data-panel.module.css";

export function PageDataPanel({
  children,
  beside,
  below
}: Readonly<{ children: ReactNode; beside?: ReactNode; below?: ReactNode }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <EditorPanel
      title={t("pageBuilder.page.data.title")}
      description={t("pageBuilder.page.data.description")}
      icon={PanelsTopLeft}
      id="page-details-disclosure"
      className={styles.surface}
    >
      <div className={beside ? styles.columns : styles.single}>
        <div className={styles.fields}>{children}</div>
        {beside && (
          <div className={styles.fields}>
            {beside}
            {below}
          </div>
        )}
      </div>
    </EditorPanel>
  );
}
