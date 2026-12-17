import { Share2 } from "lucide-react";
import type { ShellFooterExternalLink } from "../../lib/public-shell-model";
import { CmsMedia } from "./cms-media";
import { isSocialBrand, SocialBrandIcon } from "./social-brand-icon";

export function FooterSocialIcon({ link }: Readonly<{ link: ShellFooterExternalLink }>) {
  if (link.iconMedia) {
    return (
      <span className="shell-footer-link-icon" aria-hidden="true">
        <CmsMedia media={link.iconMedia} sizes="20px" />
      </span>
    );
  }

  const key = link.externalLinkKey?.trim().toLowerCase() ?? "";
  if (isSocialBrand(key)) return <SocialBrandIcon brand={key} />;
  if (key === "twitter" || key === "youtube") {
    return <img alt="" height="20" width="20" src={`/brand/social-icons/${key}.svg`} />;
  }
  return <Share2 aria-hidden size={20} strokeWidth={1.9} />;
}
