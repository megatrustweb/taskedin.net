import type { PublicMedia } from "@taskedin/shared-types-validation";
import { SiteFooter } from "../../components/shell/site-footer";
import { FloatingContact } from "../../components/shell/floating-contact";
import { SiteHeader } from "../../components/shell/site-header";
import { buildPublicMediaMap, selectPublicMedia } from "../../lib/public-media";
import { buildPublicShellModel } from "../../lib/public-shell-model";
import type { PublicBootstrap, SupportedLanguage } from "../../lib/types";
import { projectShell, type ShellDraft } from "./shell-projection";

export function SiteShellPreview({
  bootstrap,
  draft,
  media,
  language
}: Readonly<{
  bootstrap: PublicBootstrap;
  draft: ShellDraft;
  media: PublicMedia[];
  language: SupportedLanguage;
}>) {
  const data = projectShell(bootstrap, draft);
  const mediaById = buildPublicMediaMap([...bootstrap.media, ...media]);
  const model = buildPublicShellModel(
    data,
    language,
    {
      id: "site-preview",
      slugEn: "",
      slugAr: "",
      titleAr: "",
      titleEn: "",
      purpose: "HOME",
      widgets: []
    },
    mediaById
  );
  const logo = selectPublicMedia(mediaById, {
    fallbackAlt: model.brand.name,
    language,
    mediaId: data.branding?.lightLogoMediaId ?? data.branding?.primaryLogoMediaId,
    required: false,
    usage: "meaningful"
  });
  return (
    <div className="site-shell" dir={model.direction} lang={language}>
      {draft.kind === "header" ? (
        <SiteHeader logo={logo} model={model} preview />
      ) : (
        <>
          <SiteFooter logo={logo} model={model} />
          <FloatingContact
            site={data}
            language={language}
            socials={model.footer.socialLinks}
            mediaById={mediaById}
          />
        </>
      )}
    </div>
  );
}
