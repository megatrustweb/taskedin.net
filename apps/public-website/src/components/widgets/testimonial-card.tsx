import { parseQuoteRating } from "@taskedin/shared-types-validation";
import type { JsonValue } from "../../lib/types";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { hasRenderableWidgetMedia, itemText, WidgetMedia } from "./home-widget-helpers";
import { testimonialInitials } from "./testimonial-initials";
import type { WidgetBlockProps } from "./widget-types";

type TestimonialCardProps = Pick<WidgetBlockProps, "language" | "mediaById" | "widget"> & {
  description: string;
  index: number;
  item: JsonValue;
  mediaId: string;
};

function TestimonialRating({ language, rating }: { language: "ar" | "en"; rating: string }) {
  const score = parseQuoteRating(rating);
  if (score === null) return null;

  return (
    <div
      aria-label={language === "ar" ? `${rating} من 5 نجوم` : `${rating} out of 5 stars`}
      className="home-testimonial-card__rating"
      role="img"
    >
      <span aria-hidden="true" className="home-testimonial-card__stars">
        ★★★★★
        <span style={{ inlineSize: `${score * 20}%` }}>★★★★★</span>
      </span>
      <strong>{rating}</strong>
    </div>
  );
}

export function TestimonialCard({
  description: body,
  index,
  item,
  language,
  mediaById,
  mediaId,
  widget
}: Readonly<TestimonialCardProps>) {
  if (widget.presentation.dispatch !== "home") return null;
  const { config, presentation } = widget;
  const title = config.showQuoteTitle !== false && itemText(item, "title", "label");
  const description = config.showQuoteDescription !== false && body;
  const speaker = itemText(item, "name");
  const name = config.showName !== false && speaker;
  const role = config.showRole !== false && itemText(item, "role");
  const rating = config.showRating !== false && itemText(item, "rating");
  const avatar = config.showAvatar !== false;
  const initials = avatar && testimonialInitials(speaker, language);
  const portrait =
    avatar &&
    mediaId &&
    hasRenderableWidgetMedia({ fallbackAlt: speaker, language, mediaById, mediaId });
  return (
    <article
      className="home-card home-testimonial-card"
      data-card-index={index}
      data-testimonial-tone={index % 6}
    >
      <div className="home-card__body">
        <div className="home-testimonial-card__topline">
          <span aria-hidden="true" className="home-testimonial-card__quote-mark">
            “
          </span>
          {rating ? <TestimonialRating language={language} rating={rating} /> : null}
        </div>
        {title || description ? (
          <blockquote className="home-testimonial-card__quote">
            {title ? <h3>{title}</h3> : null}
            {description ? (
              <FormattedManagedText
                intensity={presentation.value.intensity}
                sectionMotion={presentation.value.motion}
                text={description}
              />
            ) : null}
          </blockquote>
        ) : null}
        {name || role || portrait || initials ? (
          <footer className="home-testimonial-card__person">
            {initials || portrait ? (
              <div aria-hidden="true" className="home-testimonial-card__avatar">
                {initials}
                {portrait ? (
                  <WidgetMedia
                    decorative
                    language={language}
                    mediaById={mediaById}
                    mediaId={mediaId}
                    resilient
                    sizes="48px"
                  />
                ) : null}
              </div>
            ) : null}
            {name || role ? (
              <span className="home-testimonial-card__identity">
                {name ? <strong>{name}</strong> : null}
                {role ? <small>{role}</small> : null}
              </span>
            ) : null}
          </footer>
        ) : null}
      </div>
    </article>
  );
}
