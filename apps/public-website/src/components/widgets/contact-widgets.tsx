import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import {
  ListChecks,
  CircleHelp,
  LayoutGrid,
  Mail,
  MessagesSquare,
  Play,
  ShieldCheck,
  Tag
} from "lucide-react";
import type { ComponentType } from "react";
import { countryOptions } from "../../lib/countries";
import { ChecklistMark } from "../ui/checklist-mark";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ContactHeading, ContactWidgetFrame } from "./contact-layout";
import { ContactDetails } from "./contact-details";
import {
  ActionLink,
  configText,
  contentItems,
  contentText,
  itemText,
  resolveRepeatedItemDestination,
  WidgetActions,
  WidgetMedia
} from "./home-widget-helpers";
import {
  ContactServiceRequestIsland,
  type ServiceRequestFormLabels
} from "./contact-service-request-island.client";
import type {
  ContactCapablePublicWidgetPresentation,
  PublicWidgetViewModel,
  WidgetBlockProps
} from "./widget-types";

function ContactHero(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  if (!contentText(widget, "title")) return null;
  return (
    <ContactWidgetFrame className="contact-hero" headingId={`${widget.id}-heading`} widget={widget}>
      <div className="contact-hero__copy">
        <ContactHeading level={1} widget={widget} />
        <WidgetActions {...props} showUnavailable />
      </div>
      <div className="contact-hero__media">
        <span aria-hidden="true">
          <MessagesSquare size={30} />
        </span>
        <WidgetMedia
          fallbackAlt={contentText(widget, "mediaAlt", "title")}
          language={language}
          mediaById={mediaById}
          mediaId={configText(widget.config, "mediaId", "backgroundMediaId")}
          priority
          sizes="(max-width: 839px) 94vw, (max-width: 1500px) 44vw, 660px"
        />
        <span aria-hidden="true">
          <Mail size={26} />
        </span>
      </div>
    </ContactWidgetFrame>
  );
}

function formLabels(widget: PublicWidgetViewModel): ServiceRequestFormLabels {
  return {
    attachment: contentText(widget, "attachmentLabel"),
    attachmentUnavailable: contentText(widget, "attachmentUnavailableLabel"),
    city: contentText(widget, "cityLabel"),
    cityPlaceholder: contentText(widget, "cityPlaceholder"),
    companyName: contentText(widget, "companyNameLabel"),
    companyNamePlaceholder: contentText(widget, "companyNamePlaceholder"),
    country: contentText(widget, "countryLabel"),
    countryPlaceholder: contentText(widget, "countryPlaceholder"),
    email: contentText(widget, "emailLabel"),
    emailPlaceholder: contentText(widget, "emailPlaceholder"),
    errorDescription: contentText(widget, "errorDescription"),
    errorTitle: contentText(widget, "errorTitle"),
    fullName: contentText(widget, "fullNameLabel"),
    fullNamePlaceholder: contentText(widget, "fullNamePlaceholder"),
    message: contentText(widget, "messageLabel"),
    messageHelp: contentText(widget, "messageHelp"),
    messagePlaceholder: contentText(widget, "messagePlaceholder"),
    phone: contentText(widget, "phoneLabel"),
    phonePlaceholder: contentText(widget, "phonePlaceholder"),
    requestType: contentText(widget, "requestTypeLabel"),
    requestTypePlaceholder: contentText(widget, "requestTypePlaceholder"),
    required: contentText(widget, "requiredLabel"),
    submit: contentText(widget, "submitLabel"),
    submitting: contentText(widget, "submittingLabel"),
    successDescription: contentText(widget, "successDescription"),
    successTitle: contentText(widget, "successTitle"),
    unavailableDescription: contentText(widget, "unavailableDescription"),
    unavailableTitle: contentText(widget, "unavailableTitle")
  };
}

function ContactServiceRequest(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, widget } = props;
  const trustItems = contentItems(widget, "cards").filter(
    (item) => itemText(item, "title") || itemText(item, "description")
  );
  if (!contentText(widget, "title")) return null;
  return (
    <ContactWidgetFrame
      className="contact-service"
      headingId={`${widget.id}-heading`}
      id="contact-request"
      widget={widget}
    >
      <ContactHeading widget={widget} />
      <div className="contact-service__layout">
        <div className="contact-service__form-panel">
          <ContactServiceRequestIsland
            buttonStyle={blockButtonStyle(widget.config, "primary")}
            captcha={bootstrap.captcha}
            countries={countryOptions(language)}
            idPrefix={widget.id}
            labels={formLabels(widget)}
            language={language}
            requestTypes={collections.requestTypes}
            submissionMode={props.editorPreview ? "preview" : "live"}
          />
        </div>
        <aside className="contact-service__trust" aria-label={contentText(widget, "trustTitle")}>
          <h3>
            <span aria-hidden="true">
              <ListChecks size={23} />
            </span>
            {contentText(widget, "trustTitle")}
          </h3>
          <div className="contact-service__trust-list">
            {trustItems.slice(0, 6).map((item, index) => (
              <article key={itemText(item, "id") || `${widget.id}-trust-${index}`}>
                <ChecklistMark size={23} />
                <div>
                  <h4>{itemText(item, "title")}</h4>
                  <FormattedManagedText text={itemText(item, "description")} />
                </div>
              </article>
            ))}
          </div>
          {contentText(widget, "privacyNotice") ? (
            <div className="contact-service__privacy">
              <ShieldCheck aria-hidden size={22} />
              <FormattedManagedText text={contentText(widget, "privacyNotice")} />
            </div>
          ) : null}
        </aside>
      </div>
    </ContactWidgetFrame>
  );
}

const helpIcons: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  grid: LayoutGrid,
  help: CircleHelp,
  play: Play,
  tag: Tag
};

function ContactHelpPaths(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const cards = contentItems(widget, "cards").filter(
    (card) => itemText(card, "title") || itemText(card, "description")
  );
  if (!contentText(widget, "title") && !cards.length) return null;
  return (
    <ContactWidgetFrame
      className="contact-help-paths"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <ContactHeading widget={widget} />
      <div className="contact-help-paths__grid">
        {cards.slice(0, 4).map((card, index) => {
          const Icon = helpIcons[itemText(card, "iconKey")] ?? LayoutGrid;
          const destination = resolveRepeatedItemDestination(
            { bootstrap, language },
            card,
            "action"
          );
          const actionLabel = itemText(card, "actionLabel");
          return (
            <article
              className="contact-help-card"
              key={itemText(card, "id") || `${widget.id}-help-${index}`}
            >
              <span className="contact-help-card__icon">
                <Icon aria-hidden size={25} strokeWidth={1.8} />
              </span>
              <h3>{itemText(card, "title")}</h3>
              <FormattedManagedText text={itemText(card, "description")} />
              {destination && actionLabel ? (
                <ActionLink
                  buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(card, index))}
                  eventName="contact_help_path_click"
                  eventParams={{ cardId: itemText(card, "id") }}
                  href={destination.href}
                  label={actionLabel}
                  newTab={destination.newTab}
                  variant="text"
                />
              ) : null}
            </article>
          );
        })}
      </div>
    </ContactWidgetFrame>
  );
}

export function ContactWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: ContactCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "contactHero":
      return <ContactHero {...props} />;
    case "contactDetails":
      return <ContactDetails {...props} />;
    case "contactServiceRequest":
      return <ContactServiceRequest {...props} />;
    case "contactHelpPaths":
      return <ContactHelpPaths {...props} />;
    default:
      return null;
  }
}
