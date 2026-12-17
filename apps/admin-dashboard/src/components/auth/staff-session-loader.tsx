"use client";

import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./staff-session-loader.module.css";

export function StaffSessionLoader() {
  const { t } = useAdminI18n();
  return (
    <main aria-busy="true" aria-live="polite" className="staff-session-loader" role="status">
      <div className={styles.root}>
        <section className={styles.card}>
          <div aria-hidden="true" className={styles.visual}>
            <span className={`${styles.orbit} ${styles.orbitOuter}`} />
            <span className={`${styles.orbit} ${styles.orbitInner}`} />
            <span className={styles.logoFrame}>
              <img
                alt=""
                className={styles.logo}
                height={72}
                src="/brand/taskedin-favicon.png"
                width={72}
              />
            </span>
          </div>

          <div className={styles.copy}>
            <span className={styles.eyebrow}>{t("auth.sessionLoader.eyebrow")}</span>
            <h1>{t("auth.sessionLoader.title")}</h1>
            <p>{t("auth.sessionLoader.description")}</p>
          </div>

          <div aria-hidden="true" className={styles.progress}>
            <span />
            <span />
            <span />
          </div>
        </section>
      </div>
    </main>
  );
}
