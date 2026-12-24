import { defaultMaintenanceBlock } from "@taskedin/shared-types-validation";
import { RotateCw } from "lucide-react";
import type { CSSProperties } from "react";
import { brandTypeOverrides, publicThemeStyle } from "../../lib/public-theme";
import type { PublicBootstrap, PublicPageResponse } from "../../lib/types";
import { PointerGlowGrid } from "../interaction/pointer-glow-grid.client";
import { PublicDocumentLanguage } from "../shell/public-document-language.client";
import { FloatingContact } from "../shell/floating-contact";
import { ManagedText } from "../ui/managed-text";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { MaintenanceCountdown } from "./maintenance-countdown.client";
import { SystemBrand } from "../system/system-brand";
import { SystemArtwork } from "../system/system-artwork";
import styles from "./maintenance.module.css";

type NoticeData = Pick<
  PublicPageResponse,
  "branding" | "language" | "siteSettings" | "media" | "theme"
>;

export function MaintenanceBlock({
  data,
  serverTime
}: Readonly<{ data: NoticeData | (NoticeData & PublicBootstrap); serverTime: number }>) {
  const { language, theme } = data;
  const block = data.siteSettings?.maintenanceBlock ?? defaultMaintenanceBlock;
  const ar = language === "ar";
  const eyebrow = ar ? block.eyebrowAr : block.eyebrowEn;
  const until =
    block.showCountdown && block.returnAt && Date.parse(block.returnAt) > serverTime
      ? block.returnAt
      : null;
  const date =
    until &&
    new Intl.DateTimeFormat(language, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC"
    }).format(Date.parse(until)) + " UTC";

  return (
    <>
      <PublicDocumentLanguage language={language} />
      <main
        className="site-shell"
        data-brand-type={brandTypeOverrides(theme, language)}
        data-motion-profile={theme.motion.profile}
        dir={ar ? "rtl" : "ltr"}
        lang={language}
        style={publicThemeStyle(theme, language) as CSSProperties}
      >
        <PointerGlowGrid selector=":scope" className={styles.stage}>
          <SystemArtwork />
          <section
            className={`shell-container ${styles.block}`}
            data-maintenance-block=""
            aria-labelledby="maintenance-title"
          >
            <SystemBrand {...data} />
            {eyebrow && <span className={styles.status}>{eyebrow}</span>}
            <h1 id="maintenance-title">
              <ManagedText text={ar ? block.titleAr : block.titleEn} />
            </h1>
            <FormattedManagedText
              className={styles.message}
              text={ar ? block.descriptionAr : block.descriptionEn}
            />
            {until && date && (
              <MaintenanceCountdown
                key={until}
                returnAt={until}
                language={language}
                serverTime={serverTime}
                fallbackDate={date}
              />
            )}
            {block.showRetry && (
              <form method="get">
                <button className={styles.retry} type="submit">
                  <RotateCw size={18} aria-hidden />
                  {ar ? block.retryLabelAr : block.retryLabelEn}
                </button>
              </form>
            )}
          </section>
        </PointerGlowGrid>
        {"footer" in data && <FloatingContact site={data} language={language} maintenance />}
      </main>
    </>
  );
}
