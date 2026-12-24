import {
  heroAccentsCollection,
  type AboutCollectionConfig
} from "../../../../components/widgets/about-widget-editor-config";
import { WidgetCollectionEditor } from "../../../../components/widgets/about-widget-editor";
import { InlineBenefitsEditor } from "../../../../components/widgets/inline-benefits-editor";
import type { WidgetEditorValue } from "../types";

const logos = {
  key: "logos",
  title: "Approved logos",
  addLabel: "Add logo",
  itemLabel: "Logo",
  localizedFields: ["label"],
  localizedFieldConfigs: [{ key: "label", label: "Label" }],
  sharedFields: ["mediaId", "iconKey", "tone"],
  sharedFieldConfigs: [
    { key: "mediaId", label: "Logo", kind: "media" },
    { key: "iconKey", label: "Fallback icon", kind: "logoIcon" },
    { key: "tone", label: "Icon color", kind: "logoTone" }
  ]
} as const satisfies AboutCollectionConfig;

const metrics = {
  key: "metrics",
  title: "Metrics",
  addLabel: "Add metric",
  itemLabel: "Metric",
  localizedFields: ["label", "prefix", "suffix"],
  localizedFieldConfigs: [
    { key: "label", label: "Label" },
    { key: "prefix", label: "Before the number" },
    { key: "suffix", label: "After the number" }
  ],
  sharedFields: ["value"],
  sharedFieldConfigs: [{ key: "value", label: "Number", kind: "metric" }]
} as const satisfies AboutCollectionConfig;

const testimonials = {
  key: "testimonials",
  title: "Customer testimonials",
  addLabel: "Add testimonial",
  itemLabel: "Testimonial",
  localizedFields: ["title", "description", "name", "role", "rating"],
  localizedFieldConfigs: [
    { key: "title", label: "Title" },
    { key: "description", label: "Description", kind: "formattedText" },
    { key: "name", label: "Name" },
    { key: "role", label: "Job title" },
    { key: "rating", label: "Rating out of 5" }
  ],
  sharedFields: ["mediaId"],
  sharedFieldConfigs: [{ key: "mediaId", label: "Speaker photo", kind: "speakerPhoto" }]
} as const satisfies AboutCollectionConfig;

const benefits = {
  key: "benefits",
  title: "Benefits",
  addLabel: "Add benefit",
  itemLabel: "Benefit",
  stringField: "label",
  localizedFields: ["label"],
  localizedFieldConfigs: [{ key: "label", label: "Label" }]
} as const satisfies AboutCollectionConfig;

export const homeCollections = {
  contactHero: [heroAccentsCollection],
  logo_grid: [logos, metrics],
  testimonialCarousel: [testimonials],
  cta_banner: [benefits]
} as const;

export function HomeCollectionFields({
  group,
  value,
  onChange
}: Readonly<{
  group: keyof typeof homeCollections;
  value: WidgetEditorValue;
  onChange: (next: WidgetEditorValue) => void;
}>) {
  if (group === "cta_banner") {
    return <InlineBenefitsEditor placement="banner" value={value} onChange={onChange} />;
  }
  return (
    <>
      {homeCollections[group].map((collection) => (
        <WidgetCollectionEditor
          key={collection.key}
          preset={group}
          collection={collection}
          onChange={onChange}
          value={value}
        />
      ))}
    </>
  );
}
