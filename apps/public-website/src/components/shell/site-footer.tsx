import type { SelectedPublicMedia } from "../../lib/public-media";
import type {
  PublicShellModel,
  ShellFooterExternalLink,
  ShellLink
} from "../../lib/public-shell-model";
import { StellarBackground } from "../interaction/background-islands.client";
import { CmsLink } from "../ui/cms-link";
import { CmsMedia } from "../ui/cms-media";
import { OfficialStoreBadge } from "../ui/official-store-badge";
import { FooterSocialIcon } from "../ui/footer-social-icon";
import { FooterContent } from "./footer-content";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import appearance from "./brand-appearance.module.css";

const storeOrder = ["google_play", "app_store"] as const;

function externalKey(link: ShellFooterExternalLink) {
  return link.externalLinkKey?.trim().toLocaleLowerCase("en") ?? "";
}

function FooterCmsLink({ link }: Readonly<{ link: ShellLink }>) {
  return (
    <CmsLink
      href={link.href}
      kind={link.kind}
      prefetch={false}
      newTab={link.kind === "external" ? link.openInNewTab : undefined}
      state="enabled"
      tracking={link.tracking}
      variant="text"
    >
      {link.label}
    </CmsLink>
  );
}

function FooterExternalLinks({
  ariaLabel,
  links,
  social = false
}: Readonly<{ ariaLabel?: string; links: ShellFooterExternalLink[]; social?: boolean }>) {
  if (!links.length) return null;
  return (
    <ul
      aria-label={ariaLabel}
      className={`shell-footer-external-links${social ? " shell-footer-socials" : ""}`}
    >
      {links.map((link) => (
        <li key={link.id}>
          <CmsLink
            href={link.href}
            kind="external"
            newTab={link.openInNewTab}
            state="enabled"
            tracking={link.tracking}
            variant="text"
          >
            {social ? (
              <>
                <FooterSocialIcon link={link} />
                <span className="shell-visually-hidden">{link.label}</span>
              </>
            ) : (
              <>
                {link.iconMedia ? (
                  <span className="shell-footer-link-icon" aria-hidden="true">
                    <CmsMedia media={link.iconMedia} sizes="24px" />
                  </span>
                ) : null}
                <span>{link.label}</span>
              </>
            )}
          </CmsLink>
        </li>
      ))}
    </ul>
  );
}

function FooterStoreLinks({
  language,
  links
}: Readonly<{ language: PublicShellModel["language"]; links: ShellFooterExternalLink[] }>) {
  const stores = storeOrder.flatMap((key) => {
    const link = links.find((candidate) => externalKey(candidate) === key);
    return link ? [{ key, link }] : [];
  });
  if (!stores.length) return null;

  return (
    <section className="shell-footer-download" aria-labelledby="shell-footer-download-title">
      <h2 id="shell-footer-download-title">
        {language === "ar" ? "حمّل التطبيق" : "Download the app"}
      </h2>
      <div className="shell-footer-store-links">
        {stores.map(({ key, link }) => (
          <CmsLink
            href={link.href}
            key={link.id}
            kind="external"
            newTab={link.openInNewTab}
            state="enabled"
            tracking={link.tracking}
            variant="text"
          >
            <OfficialStoreBadge
              alt={link.label}
              store={key === "app_store" ? "app-store" : "google-play"}
            />
          </CmsLink>
        ))}
      </div>
    </section>
  );
}

export function SiteFooter({
  logo,
  model
}: Readonly<{ logo: SelectedPublicMedia | null; model: PublicShellModel }>) {
  const footer = model.footer;
  const storeLinks = footer.platformLinks.filter((link) =>
    storeOrder.includes(externalKey(link) as (typeof storeOrder)[number])
  );
  const otherPlatformLinks = footer.platformLinks.filter(
    (link) => !storeOrder.includes(externalKey(link) as (typeof storeOrder)[number])
  );
  const currentYear = new Date().getFullYear();
  return (
    <footer className="shell-footer">
      <StellarBackground intensity={38} variant="stars" />
      {/* A streamed decoration can land outside the footer until React moves
          it. The static stars only need the existing gradient, not a canvas. */}
      <noscript>
        <div
          aria-hidden="true"
          className="background-decoration taskedin-stellar-background"
          data-stellar-background="stars"
          data-stellar-state="static"
        />
      </noscript>
      <div className="shell-footer-upper">
        <div className="shell-container shell-footer-layout">
          <div className="shell-footer-brand">
            <a className="shell-brand shell-brand--footer" href={model.brand.homeHref}>
              {logo ? (
                <CmsMedia media={logo} sizes="(max-width: 599px) 142px, 170px" />
              ) : (
                <span>{model.brand.name}</span>
              )}
            </a>
            {footer.brandDescription &&
              (/[*\n]|__|\]\(/.test(footer.brandDescription) ? (
                <FormattedManagedText
                  className={appearance.description}
                  text={footer.brandDescription}
                />
              ) : (
                <p>{footer.brandDescription}</p>
              ))}
            {footer.contacts.length ? (
              <dl className="shell-footer-contacts">
                {footer.contacts.map((contact) => (
                  <div key={contact.id}>
                    {contact.label ? <dt>{contact.label}</dt> : null}
                    <dd>{contact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            <FooterExternalLinks
              ariaLabel={model.language === "ar" ? "قنوات التواصل الاجتماعي" : "Social media"}
              links={footer.socialLinks}
              social
            />
            <FooterStoreLinks language={model.language} links={storeLinks} />
            <FooterExternalLinks links={otherPlatformLinks} />
            {footer.companyProfile ? (
              <div className="shell-footer-company-profile">
                <FooterCmsLink link={footer.companyProfile} />
              </div>
            ) : null}
          </div>
          {footer.groups.length ? (
            <div className="shell-footer-groups">
              {footer.groups.map((group, index) => (
                <FooterContent group={group} key={`${group.id}-${index}`} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <div className="shell-footer-lower">
        <div className="shell-container shell-footer-legal" dir="ltr">
          <p className="shell-footer-copyright" dir={model.direction}>
            <span aria-hidden="true">©</span> {currentYear} <strong>{model.brand.name}.</strong>{" "}
            {model.language === "ar" ? "جميع الحقوق محفوظة." : "All rights reserved."}
          </p>
          {footer.policyGroups.length ? (
            <div className="shell-footer-policy-groups" dir={model.direction}>
              {footer.policyGroups.map((group, index) => (
                <FooterContent group={group} key={`${group.id}-${index}`} showTitle={false} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </footer>
  );
}
