import type { CSSProperties } from "react";
import type { PublicPopupCampaign } from "@taskedin/shared-types-validation";

import { buildPublicMediaMap, selectPublicMedia } from "../lib/public-media";
import { buildPublicShellModel } from "../lib/public-shell-model";
import { brandTypeOverrides, publicThemeStyle } from "../lib/public-theme";
import type { PublicBootstrap, PublicPage, SupportedLanguage } from "../lib/types";
import { AnalyticsScripts } from "./analytics-scripts";
import { LinkPreviews } from "./link-preview/link-previews.client";
import { PublicFamilyStyles } from "./public-family-styles";
import { PublicDocumentLanguage } from "./shell/public-document-language.client";
import { SiteFooter } from "./shell/site-footer";
import { FloatingContact } from "./shell/floating-contact";
import { SiteHeader } from "./shell/site-header";
import { ScrollToTopButton } from "./shell/scroll-to-top.client";
import { SmoothScrollController } from "./shell/smooth-scroll-controller.client";
import { LivePromotionalPopup } from "./popup/live-promotional-popup.client";

export function PublicShell({
  bootstrap,
  children,
  language,
  languageSwitchHref,
  nonce,
  page,
  popups,
  preview = false
}: Readonly<{
  bootstrap: PublicBootstrap;
  children: React.ReactNode;
  language: SupportedLanguage;
  languageSwitchHref?: string;
  nonce?: string;
  page: PublicPage;
  popups?: readonly PublicPopupCampaign[];
  preview?: boolean;
}>) {
  const mediaById = buildPublicMediaMap(bootstrap.media);
  const model = buildPublicShellModel(bootstrap, language, page, mediaById, {
    languageSwitchHref
  });
  const logo = (mediaId?: string | null) =>
    selectPublicMedia(mediaById, {
      fallbackAlt: model.brand.name,
      language,
      mediaId,
      required: false,
      usage: "meaningful"
    });
  const branding = bootstrap.branding;
  const light = logo(branding?.lightLogoMediaId) ?? logo(branding?.primaryLogoMediaId);
  const dark = logo(branding?.darkLogoMediaId);
  const headerLogo = light ?? dark;
  const footerLogo = headerLogo ?? logo(branding?.secondaryLogoMediaId);

  return (
    <>
      {!preview ? <PublicDocumentLanguage language={language} rememberForDownloads /> : null}
      <PublicFamilyStyles
        includeInactive={preview}
        language={language}
        purpose={page.purpose}
        widgets={page.widgets ?? []}
      />
      <div
        className="site-shell"
        data-brand-type={brandTypeOverrides(bootstrap.theme, language)}
        data-motion-profile={bootstrap.theme.motion.profile}
        dir={model.direction}
        lang={language}
        style={publicThemeStyle(bootstrap.theme, language) as CSSProperties}
      >
        {!preview ? <SmoothScrollController /> : null}
        {!preview && <LinkPreviews key={page.id + language} language={language} />}
        {!preview ? (
          <AnalyticsScripts
            nonce={nonce}
            settings={bootstrap.siteSettings}
            language={language}
            purpose={page.purpose ?? "STANDARD"}
          />
        ) : null}
        <SiteHeader logo={headerLogo} darkLogo={dark} model={model} preview={preview} />
        <main className="site-main" id={page.id}>
          {children}
        </main>
        {!preview ? <ScrollToTopButton language={language} /> : null}
        {!preview && (
          <FloatingContact
            site={bootstrap}
            language={language}
            socials={model.footer.socialLinks}
            mediaById={mediaById}
          />
        )}
        <SiteFooter logo={footerLogo} model={model} />
        {!preview && popups?.length ? (
          <LivePromotionalPopup
            key={JSON.stringify([
              page.id,
              language,
              ...popups.map(({ id, publicRevision }) => [id, publicRevision])
            ])}
            campaigns={popups}
            language={language}
            pageId={page.id}
            themeStyle={publicThemeStyle(bootstrap.theme, language) as CSSProperties}
          />
        ) : null}
      </div>
    </>
  );
}
