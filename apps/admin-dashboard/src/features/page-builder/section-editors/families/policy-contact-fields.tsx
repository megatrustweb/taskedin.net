import type { WidgetConfig } from "../types";
import { bilingualText, sectionCta } from "./base-fields";

export {
  PolicyWidgetEditor,
  type PolicyWidgetPreset
} from "../../../../components/widgets/policy-widget-editor";

export const policyContactSectionConfigs: Record<string, WidgetConfig> = {
  contact_info: {
    title: "Contact Info",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Section title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("emailLabel", "Email label"),
      bilingualText("phoneLabel", "Phone label"),
      bilingualText("addressLabel", "Office/address label"),
      bilingualText("hoursLabel", "Working-hours label"),
      bilingualText("addressValue", "Office/address value", "formattedText"),
      bilingualText("hoursValue", "Working-hours value", "formattedText"),
      bilingualText("missingValueLabel", "Missing-value message"),
      bilingualText("supportTitle", "Support callout title"),
      bilingualText("supportDescription", "Support callout description", "formattedText"),
      bilingualText("supportLabel", "Support action label"),
      bilingualText("socialTitle", "Social links title"),
      { key: "phone", label: "Published phone", kind: "text", target: "config" },
      { key: "email", label: "Published email", kind: "text", target: "config" },
      { key: "whatsapp", label: "Published WhatsApp", kind: "text", target: "config" },
      {
        key: "socialExternalLinkKeys",
        label: "Social links",
        kind: "contactLinks",
        target: "config"
      }
    ]
  },
  service_request_form: {
    title: "Service Request Form",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("fullNameLabel", "Full-name label"),
      bilingualText("fullNamePlaceholder", "Full-name placeholder"),
      bilingualText("companyNameLabel", "Company-name label"),
      bilingualText("companyNamePlaceholder", "Company-name placeholder"),
      bilingualText("emailLabel", "Email label"),
      bilingualText("emailPlaceholder", "Email placeholder"),
      bilingualText("phoneLabel", "Phone label"),
      bilingualText("phonePlaceholder", "Phone placeholder"),
      bilingualText("countryLabel", "Country label"),
      bilingualText("countryPlaceholder", "Country placeholder"),
      bilingualText("cityLabel", "City label"),
      bilingualText("cityPlaceholder", "City placeholder"),
      bilingualText("requestTypeLabel", "Request-type label"),
      bilingualText("requestTypePlaceholder", "Request-type placeholder"),
      bilingualText("messageLabel", "Message label"),
      bilingualText("messagePlaceholder", "Message placeholder"),
      bilingualText("messageHelp", "Message help"),
      bilingualText("attachmentLabel", "Attachment label"),
      bilingualText("attachmentUnavailableLabel", "Unavailable attachment message"),
      bilingualText("submitLabel", "Submit label"),
      bilingualText("submittingLabel", "Submitting label"),
      bilingualText("successTitle", "Success title"),
      bilingualText("successDescription", "Success description", "formattedText"),
      bilingualText("errorTitle", "Error title"),
      bilingualText("errorDescription", "Error description", "formattedText"),
      bilingualText("unavailableTitle", "Unavailable form title"),
      bilingualText("unavailableDescription", "Unavailable form description", "formattedText"),
      bilingualText("requiredLabel", "Required-field label"),
      bilingualText("trustTitle", "Trust-list title"),
      bilingualText("privacyNotice", "Privacy notice", "formattedText")
    ]
  },
  our_platforms: {
    title: "Our Platforms",
    fields: [{ key: "displayStyle", label: "Display style", kind: "text", target: "config" }]
  },
  policy_rich_text: {
    title: "Policy Rich Text",
    fields: [bilingualText("html", "Policy rich text", "richText")]
  },
  status_message: {
    title: "Status Message",
    fields: [
      bilingualText("eyebrow", "Status label"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      sectionCta("primary", "Home button")
    ]
  }
};
