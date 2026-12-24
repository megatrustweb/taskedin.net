import { taskedinSiteName } from "@taskedin/shared-types-validation/public-site-identity";
import { buildPublicMediaMap, selectPublicMedia } from "../../lib/public-media";
import type { PublicBootstrap, SupportedLanguage } from "../../lib/types";
import appearance from "../shell/brand-appearance.module.css";
import { CmsMedia } from "../ui/cms-media";
import styles from "./system-brand.module.css";
export function SystemBrand({
  branding,
  language,
  media
}: Readonly<Pick<PublicBootstrap, "branding" | "media"> & { language: SupportedLanguage }>) {
  const images = buildPublicMediaMap(media);
  const name = taskedinSiteName(branding);
  const logo = (mediaId?: string | null) =>
    selectPublicMedia(images, {
      fallbackAlt: name,
      language,
      mediaId,
      required: false,
      usage: "meaningful"
    });
  const dark = logo(branding?.darkLogoMediaId);
  const light = logo(branding?.lightLogoMediaId) ?? logo(branding?.primaryLogoMediaId) ?? dark;
  return (
    <div className={styles.logo} data-light-only={light && !dark ? "" : undefined}>
      {dark && dark !== light ? (
        <>
          <span className={appearance.light}>
            <CmsMedia media={light} priority sizes="178px" />
          </span>
          <span className={appearance.dark}>
            <CmsMedia media={dark} sizes="178px" />
          </span>
        </>
      ) : light ? (
        <CmsMedia media={light} priority sizes="178px" />
      ) : (
        name
      )}
    </div>
  );
}
