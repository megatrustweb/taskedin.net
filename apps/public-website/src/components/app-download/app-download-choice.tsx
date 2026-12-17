import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";

import { OfficialStoreBadge } from "../ui/official-store-badge";
import styles from "./app-download-choice.module.css";

type AppDownloadChoiceProps = {
  androidUrl?: string | null;
  iosUrl?: string | null;
  state?: "not-found" | "unavailable";
};

export function AppDownloadChoice({
  androidUrl,
  iosUrl,
  state = "unavailable"
}: Readonly<AppDownloadChoiceProps>) {
  const safeIosUrl = sanitizePublicHttpUrl(iosUrl);
  const safeAndroidUrl = sanitizePublicHttpUrl(androidUrl);
  const available = Boolean(safeIosUrl && safeAndroidUrl);
  const unavailableTitle =
    state === "not-found" ? "Download link not found" : "Download temporarily unavailable";
  const unavailableTitleAr =
    state === "not-found" ? "رابط التحميل غير موجود" : "التحميل غير متاح مؤقتًا";

  return (
    <main className={styles.page} dir="ltr" lang="en">
      <section aria-labelledby="app-download-title" className={styles.card}>
        <header className={styles.header}>
          <img
            alt="Taskedin"
            className={styles.brandMark}
            height="72"
            src="/brand/taskedin-favicon.png"
            width="72"
          />
          <p className={styles.brandName}>Taskedin</p>
          {available ? (
            <>
              <h1 id="app-download-title">Choose your store</h1>
              <p className={styles.arabicTitle} dir="rtl" lang="ar">
                اختر متجر التطبيقات
              </p>
              <p className={styles.supportingCopy}>
                Continue with the official store for your device.
                <span dir="rtl" lang="ar">
                  تابع إلى المتجر الرسمي المناسب لجهازك.
                </span>
              </p>
            </>
          ) : (
            <>
              <h1 id="app-download-title">{unavailableTitle}</h1>
              <p className={styles.arabicTitle} dir="rtl" lang="ar">
                {unavailableTitleAr}
              </p>
              <p className={styles.supportingCopy}>
                Please return to Taskedin and try again later.
                <span dir="rtl" lang="ar">
                  يرجى العودة إلى Taskedin والمحاولة مرة أخرى لاحقًا.
                </span>
              </p>
            </>
          )}
        </header>

        {available && safeIosUrl && safeAndroidUrl ? (
          <nav aria-label="App download stores" className={styles.storeLinks} dir="ltr">
            <a
              aria-label="Download Taskedin on the App Store"
              className={styles.storeLink}
              href={safeIosUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <OfficialStoreBadge alt="Download on the App Store" store="app-store" />
            </a>
            <a
              aria-label="Get Taskedin on Google Play"
              className={styles.storeLink}
              href={safeAndroidUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <OfficialStoreBadge alt="Get it on Google Play" store="google-play" />
            </a>
          </nav>
        ) : null}

        <a className={styles.returnLink} href="/">
          <span>Return to Taskedin</span>
          <span dir="rtl" lang="ar">
            العودة إلى Taskedin
          </span>
        </a>
      </section>
    </main>
  );
}
