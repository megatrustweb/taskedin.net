import {
  blockButtonStyle,
  type BlockButtonStyle
} from "@taskedin/shared-types-validation/button-styles";
import {
  ArrowUpRight,
  Share2,
  Clock3,
  Headphones,
  Mail,
  MapPin,
  MessageCircle,
  Phone
} from "lucide-react";
import type { ComponentType } from "react";
import { contactSocialLinks } from "../../lib/public-shell-model";
import { FooterSocialIcon } from "../ui/footer-social-icon";
import { CmsLink, withButtonStyle } from "../ui/cms-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ContactHeading, ContactWidgetFrame } from "./contact-layout";
import {
  ActionLink,
  configText,
  contentText,
  resolveExternalDestination
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

function stringList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string" && Boolean(entry.trim()))
    : [];
}

function safeEmail(value: string) {
  const normalized = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) ? normalized : "";
}

function safePhone(value: string) {
  const normalized = value.trim();
  const dialable = normalized.replace(/[\s().-]/g, "");
  return /^\+?\d{7,15}$/.test(dialable) ? { dialable, display: normalized } : null;
}

type ContactDetail = {
  action?: { href: string; label: string };
  buttonStyle?: BlockButtonStyle;
  maskedPhone?: boolean;
  Icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  label: string;
  value: string;
};

function ContactDetailCard({ detail }: Readonly<{ detail: ContactDetail }>) {
  return (
    <article className="contact-detail-card">
      <span className="contact-detail-card__icon">
        <detail.Icon aria-hidden size={23} strokeWidth={1.8} />
      </span>
      <div>
        <h3>{detail.label}</h3>
        {detail.action ? (
          <a
            className={withButtonStyle("contact-detail-card__action", detail.buttonStyle)}
            href={detail.action.href}
          >
            <bdi dir="ltr">{detail.action.label}</bdi>
            <ArrowUpRight aria-hidden size={19} />
          </a>
        ) : detail.maskedPhone ? (
          <bdi className="contact-detail-card__number" dir="ltr">
            {detail.value}
          </bdi>
        ) : (
          <FormattedManagedText text={detail.value} />
        )}
      </div>
    </article>
  );
}

export function ContactDetails(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const email = safeEmail(configText(widget.config, "email"));
  const number = configText(widget.config, "phone").trim();
  const phone = safePhone(number);
  // A masked number can be illustrated without turning its remaining digits into a call.
  const maskedPhone = /^\+?[\dXx][\dXx ().-]{5,28}[\dXx]$/.test(number) && /[Xx]/.test(number);
  const whatsapp = safePhone(configText(widget.config, "whatsapp"));
  const missingLabel = contentText(widget, "missingValueLabel");
  const details: ContactDetail[] = [
    {
      action: email ? { href: `mailto:${email}`, label: email } : undefined,
      buttonStyle: blockButtonStyle(widget.config, "email"),
      Icon: Mail,
      label: contentText(widget, "emailLabel"),
      value: email
    },
    {
      action: phone ? { href: `tel:${phone.dialable}`, label: phone.display } : undefined,
      buttonStyle: blockButtonStyle(widget.config, "phone"),
      Icon: Phone,
      label: contentText(widget, "phoneLabel"),
      maskedPhone,
      value: phone?.display ?? (maskedPhone ? number : "")
    },
    {
      Icon: MapPin,
      label: contentText(widget, "addressLabel"),
      value: contentText(widget, "addressValue")
    },
    {
      Icon: Clock3,
      label: contentText(widget, "hoursLabel"),
      value: contentText(widget, "hoursValue")
    }
  ].filter((detail) => Boolean(detail.value));
  const supportKey = configText(widget.config, "supportExternalLinkKey");
  const support = resolveExternalDestination(bootstrap, language, supportKey);
  const socialLinks = contactSocialLinks(
    bootstrap,
    language,
    props.mediaById,
    stringList(widget.config.socialExternalLinkKeys)
  );
  const supportTitle = contentText(widget, "supportTitle");
  const empty = !details.length && !whatsapp && !socialLinks.length && !supportTitle;
  if (empty && !missingLabel) return null;
  return (
    <ContactWidgetFrame
      className="contact-details"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <ContactHeading widget={widget} />
      <div className="contact-details__grid">
        {details.map((detail) => (
          <ContactDetailCard detail={detail} key={detail.action?.href ?? detail.label} />
        ))}
        {supportTitle ? (
          <div className="contact-support-callout">
            <span className="contact-support-callout__icon">
              <Headphones aria-hidden size={22} />
            </span>
            <div>
              <h3>{contentText(widget, "supportTitle")}</h3>
              <FormattedManagedText text={contentText(widget, "supportDescription")} />
            </div>
            {support && contentText(widget, "supportLabel") ? (
              <ActionLink
                buttonStyle={blockButtonStyle(widget.config, "primary")}
                eventName="contact_support_click"
                href={support.href}
                label={contentText(widget, "supportLabel")}
                newTab={support.newTab}
                variant="secondary"
              />
            ) : null}
          </div>
        ) : null}
        {socialLinks.length ? (
          <div className="contact-socials">
            <span className="contact-socials__icon">
              <Share2 aria-hidden size={23} strokeWidth={1.8} />
            </span>
            <h3>{contentText(widget, "socialTitle")}</h3>
            <ul className="contact-socials__list">
              {socialLinks.map((link) => (
                <li key={link.href} title={link.label}>
                  <CmsLink
                    href={link.href}
                    kind="external"
                    newTab={link.openInNewTab}
                    state="enabled"
                    tracking={{
                      eventName: "contact_social_click",
                      eventParams: { key: link.externalLinkKey }
                    }}
                    variant="text"
                  >
                    <FooterSocialIcon link={link} />
                    <span className="shell-visually-hidden">{link.label}</span>
                  </CmsLink>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {empty ? <FormattedManagedText text={missingLabel} /> : null}
      </div>
      {whatsapp ? (
        <a
          className={withButtonStyle(
            "contact-details__whatsapp",
            blockButtonStyle(widget.config, "whatsapp")
          )}
          href={`https://wa.me/${whatsapp.dialable.replace("+", "")}`}
          rel="noopener noreferrer"
          target="_blank"
        >
          <MessageCircle aria-hidden size={18} />
          <span>WhatsApp</span>
        </a>
      ) : null}
    </ContactWidgetFrame>
  );
}
