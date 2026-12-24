import type { PublicFeatureDetailCtaContent } from "@taskedin/shared-types-validation";

import { FeatureIcon } from "../ui/feature-icon";
import { SectionHeading } from "../ui/section-heading";
import { WidgetActions } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function FeatureDetailCta({
  content,
  ...props
}: Readonly<WidgetBlockProps & { content: PublicFeatureDetailCtaContent }>) {
  return (
    <div className="feature-detail-cta__content">
      <SectionHeading
        description={content.description}
        eyebrow={content.eyebrow}
        id={`${props.widget.id}-heading`}
        title={content.title}
      />
      <WidgetActions {...props} />
      <ul className="feature-detail-trust-list" role="list">
        {content.trustItems.map((item) => (
          <li key={item.id}>
            <FeatureIcon
              aria-hidden
              iconKey={item.iconKey}
              style={{ color: item.iconColor }}
              size={20}
              strokeWidth={1.8}
            />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
