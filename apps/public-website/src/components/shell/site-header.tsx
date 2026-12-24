import { Languages } from "lucide-react";

import type { SelectedPublicMedia } from "../../lib/public-media";
import type { PublicShellModel } from "../../lib/public-shell-model";
import { CmsLink } from "../ui/cms-link";
import { CmsMedia } from "../ui/cms-media";
import { HeaderMotionController } from "./header-motion.client";
import { MarketingBanner } from "./marketing-banner.client";
import { PublicColorSchemeMenu } from "./public-color-scheme-menu.client";
import { SiteHeaderAction } from "./site-header-action";
import { SiteNavigation } from "./site-navigation.client";
import appearance from "./brand-appearance.module.css";

export function SiteHeader({
  logo,
  darkLogo,
  model,
  preview = false
}: Readonly<{
  logo: SelectedPublicMedia | null;
  darkLogo?: SelectedPublicMedia | null;
  model: PublicShellModel;
  preview?: boolean;
}>) {
  const showAlternate =
    darkLogo && logo && "id" in darkLogo && "id" in logo && darkLogo.id !== logo.id;
  const mark = logo ? (
    <CmsMedia media={logo} priority sizes="(max-width: 599px) 142px, 170px" />
  ) : (
    <span>{model.brand.name}</span>
  );
  return (
    <header className="shell-header" data-scroll-state="top" data-site-header>
      <HeaderMotionController />
      {model.header.marketingBannerText ? (
        <MarketingBanner
          backgroundColor={model.header.bannerBackgroundColor}
          textColor={model.header.bannerTextColor}
          dismissLabel={model.labels.closeBanner}
          preview={preview}
          text={model.header.marketingBannerText}
        />
      ) : null}
      <div className="shell-header-row shell-header-container">
        <a className="shell-brand" href={model.brand.homeHref}>
          {showAlternate ? (
            <>
              <span className={appearance.light}>{mark}</span>
              <span className={appearance.dark}>
                <CmsMedia media={darkLogo} sizes="(max-width: 599px) 142px, 170px" />
              </span>
            </>
          ) : (
            mark
          )}
        </a>
        <SiteNavigation
          model={{
            brand: model.brand,
            header: model.header,
            labels: model.labels,
            navigation: model.navigation
          }}
        />
        <div className="shell-header-end">
          <div className="shell-header-tools">
            <span className="shell-header-tool shell-header-tool--language">
              <CmsLink
                ariaDescribedBy="shell-language-tooltip"
                href={model.languageSwitch.href}
                kind="internal"
                prefetch={false}
                state="enabled"
                tracking={model.languageSwitch.tracking}
                variant="text"
              >
                <Languages aria-hidden="true" />
                <span className="shell-visually-hidden">{model.languageSwitch.ariaLabel}</span>
              </CmsLink>
              <span className="shell-header-tooltip" id="shell-language-tooltip" role="tooltip">
                {model.languageSwitch.ariaLabel}
              </span>
            </span>
            <PublicColorSchemeMenu language={model.language} />
          </div>
          <div className="shell-actions shell-actions--desktop">
            {model.header.actions.map((action) => (
              <span className={`shell-action shell-action--${action.emphasis}`} key={action.id}>
                <SiteHeaderAction action={action} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}
