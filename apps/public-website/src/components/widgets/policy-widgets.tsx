import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import {
  ArrowRight,
  Info,
  CircleHelp,
  FileText,
  Mail,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Truck,
  type LucideIcon
} from "lucide-react";
import { preparePolicyDocument } from "@taskedin/cms-page-builder-engine";
import {
  publicPolicyDocumentSettingsSchema,
  publicPolicyRelatedCardSchema
} from "@taskedin/shared-types-validation";

import { asArray, asObject } from "../../lib/i18n";
import { resolvePublicCtaDestination } from "../../lib/public-cta";
import { PolicyTableOfContentsIsland } from "../interaction/policy-toc-island.client";
import { CmsLink } from "../ui/cms-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import { PolicyHero, PolicyWidgetFrame, policyContentText } from "./policy-layout";
import type { PolicyCapablePublicWidgetPresentation, WidgetBlockProps } from "./widget-types";

function PolicyDocument(props: Readonly<WidgetBlockProps>) {
  const { language, widget } = props;
  const settingsResult = publicPolicyDocumentSettingsSchema.safeParse(
    asObject(widget.config.policy)
  );
  const settings = settingsResult.success
    ? settingsResult.data
    : publicPolicyDocumentSettingsSchema.parse({});
  const prepared = preparePolicyDocument(policyContentText(widget, "html"), widget.id);
  const tocLabel =
    policyContentText(widget, "tableOfContentsLabel") ||
    (language === "ar" ? "في هذه الصفحة" : "On this page");
  const emptyState =
    policyContentText(widget, "emptyState") ||
    (language === "ar"
      ? "النص القانوني العربي غير متاح بعد."
      : "English legal copy is not available yet.");

  return (
    <PolicyWidgetFrame className="policy-document" widget={widget}>
      {settings.copyStatus === "pending" && policyContentText(widget, "pendingNotice") ? (
        <aside className="policy-pending-notice" role="note">
          <Info aria-hidden size={21} />
          <p>{policyContentText(widget, "pendingNotice")}</p>
        </aside>
      ) : null}
      {prepared.html ? (
        <div className="policy-document__layout">
          {settings.showTableOfContents && prepared.headings.length > 0 ? (
            <aside className="policy-document__toc">
              <PolicyTableOfContentsIsland
                headings={prepared.headings}
                label={tocLabel}
                trackReadingPosition
              />
            </aside>
          ) : null}
          <article
            className="policy-document__article"
            dangerouslySetInnerHTML={{ __html: prepared.html }}
            lang={language}
          />
        </div>
      ) : (
        <p className="policy-document__empty" role="status">
          {emptyState}
        </p>
      )}
    </PolicyWidgetFrame>
  );
}

const policyIcons: Record<string, LucideIcon> = {
  contact: Mail,
  delivery: Truck,
  document: FileText,
  help: CircleHelp,
  privacy: ShieldCheck,
  returns: RotateCcw,
  terms: ScrollText
};

function PolicyRelated(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const cards = asArray(widget.content.cards)
    .map((card) => publicPolicyRelatedCardSchema.safeParse(card))
    .filter((result) => result.success)
    .map((result) => result.data);
  const title = policyContentText(widget, "title");
  if (!title && cards.length === 0) return null;
  const headingId = `${widget.id}-heading`;

  return (
    <PolicyWidgetFrame
      className="policy-related"
      headingId={title ? headingId : undefined}
      widget={widget}
    >
      <header className="policy-section-heading">
        {policyContentText(widget, "eyebrow") ? (
          <p className="policy-eyebrow">{policyContentText(widget, "eyebrow")}</p>
        ) : null}
        {title ? (
          <h2 id={headingId}>
            <ManagedText text={title} sectionMotion="none" />
          </h2>
        ) : null}
        <FormattedManagedText
          text={policyContentText(widget, "description")}
          sectionMotion="none"
        />
      </header>
      <div className="policy-related__grid">
        {cards.map((card, index) => {
          const Icon = policyIcons[card.iconKey] ?? FileText;
          const destination = resolvePublicCtaDestination({
            defaultLanguage: bootstrap.defaultLanguage,
            externalLinkKey: card.actionExternalLinkKey,
            externalLinks: bootstrap.externalLinks,
            language,
            link: card.actionLink,
            pageId: card.actionPageId,
            routeCatalogue: bootstrap.routeCatalogue
          });
          return (
            <article className="policy-related-card" key={card.id}>
              <span className="policy-related-card__icon">
                <Icon aria-hidden size={24} />
              </span>
              <h3>
                <ManagedText text={card.title} sectionMotion="none" />
              </h3>
              {card.description ? (
                <FormattedManagedText text={card.description} sectionMotion="none" />
              ) : null}
              {destination ? (
                <CmsLink
                  buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(card, index))}
                  href={destination.href}
                  kind={destination.kind}
                  prefetch={false}
                  newTab={destination.newTab}
                  state="enabled"
                  variant="text"
                >
                  {card.actionLabel}
                  <ArrowRight aria-hidden className="policy-directional-icon" size={17} />
                </CmsLink>
              ) : null}
            </article>
          );
        })}
      </div>
    </PolicyWidgetFrame>
  );
}

function PolicyCta(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const title = policyContentText(widget, "title");
  if (!title) return null;
  const label = policyContentText(widget, "actionLabel");
  const destination = resolvePublicCtaDestination({
    defaultLanguage: bootstrap.defaultLanguage,
    externalLinkKey: policyContentText(widget, "actionExternalLinkKey"),
    externalLinks: bootstrap.externalLinks,
    language,
    link: policyContentText(widget, "actionLink"),
    pageId: policyContentText(widget, "actionPageId"),
    routeCatalogue: bootstrap.routeCatalogue
  });
  const headingId = `${widget.id}-heading`;
  return (
    <PolicyWidgetFrame className="policy-cta" headingId={headingId} widget={widget}>
      <div className="policy-cta__copy">
        <h2 id={headingId}>
          <ManagedText text={title} sectionMotion="none" />
        </h2>
        <FormattedManagedText
          text={policyContentText(widget, "description")}
          sectionMotion="none"
        />
      </div>
      {label ? (
        destination ? (
          <CmsLink
            buttonStyle={blockButtonStyle(widget.config, "primary")}
            href={destination.href}
            kind={destination.kind}
            prefetch={false}
            newTab={destination.newTab}
            state="enabled"
            variant="primary"
          >
            {label}
          </CmsLink>
        ) : (
          <CmsLink
            buttonStyle={blockButtonStyle(widget.config, "primary")}
            state="disabled"
            variant="primary"
          >
            {label}
          </CmsLink>
        )
      ) : null}
    </PolicyWidgetFrame>
  );
}

export function PolicyWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: PolicyCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "policyHero":
      return <PolicyHero {...props} />;
    case "policyDocument":
      return <PolicyDocument {...props} />;
    case "policyRelated":
      return <PolicyRelated {...props} />;
    case "policyCta":
      return <PolicyCta {...props} />;
    default:
      return null;
  }
}
