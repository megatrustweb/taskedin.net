import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import { House } from "lucide-react";

import { localizedInternalPath, stringFrom } from "../../lib/i18n";
import { TrackedLink } from "../tracked-link";
import { withButtonStyle } from "../ui/cms-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import type { WidgetBlockProps } from "./widget-types";

export function StatusMessageWidget({
  bootstrap,
  language,
  widget
}: Readonly<Pick<WidgetBlockProps, "bootstrap" | "language" | "widget">>) {
  const { config, content } = widget;
  const eyebrow = stringFrom(content.eyebrow) || (language === "ar" ? "خطأ 404" : "Error 404");
  const title =
    stringFrom(content.title) ||
    (language === "ar" ? "عذراً، هذه الصفحة غير موجودة" : "Sorry, this page isn’t here");
  const description =
    stringFrom(content.description) ||
    (language === "ar"
      ? "قد يكون الرابط قد تغيّر أو لم يعد متاحاً. يمكنك العودة إلى الصفحة الرئيسية ومتابعة التصفح."
      : "The link may have changed or is no longer available. Return home to continue exploring Taskedin.");
  const primaryLabel =
    stringFrom(content.primaryCtaLabel) ||
    (language === "ar" ? "العودة إلى الرئيسية" : "Back to home");
  const primaryPath = localizedInternalPath(
    stringFrom(config.primaryCtaLink) || "/",
    language,
    bootstrap.defaultLanguage
  );

  return (
    <section className="status-message" aria-labelledby={`${widget.id}-title`}>
      <div className="status-message__container">
        <div className="status-message__visual" aria-hidden="true">
          <span className="status-message__brand-mark" />
          <strong>404</strong>
        </div>
        <div className="status-message__content">
          <p className="status-message__eyebrow">{eyebrow}</p>
          <h1 id={`${widget.id}-title`}>
            <ManagedText text={title} />
          </h1>
          <FormattedManagedText className="status-message__description" text={description} />
          <TrackedLink
            className={withButtonStyle(
              "cms-link cms-link--primary status-message__action",
              blockButtonStyle(config, "primary")
            )}
            eventName="not_found_home_click"
            eventParams={{ language }}
            href={primaryPath}
            navigation="internal"
          >
            <House aria-hidden size={18} strokeWidth={2} />
            <span>{primaryLabel}</span>
          </TrackedLink>
        </div>
      </div>
    </section>
  );
}
