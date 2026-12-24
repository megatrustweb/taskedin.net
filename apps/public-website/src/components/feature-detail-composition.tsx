import { Fragment, type ReactNode } from "react";

import { asObject } from "../lib/i18n";
import type { PublicPageWidget } from "../lib/types";
import { SectionTableOfContents } from "./interaction/policy-toc-island.client";
import type { RendererProps } from "./widgets/widget-types";

const guideLabels: Readonly<Record<string, { ar: string; en: string }>> = {
  featureDetailProblem: { ar: "التحديات", en: "Challenges" },
  featureDetailProcess: { ar: "كيف تعمل؟", en: "How it works" },
  featureDetailBenefits: { ar: "الفوائد والفرق", en: "Benefits and teams" },
  featureDetailMedia: { ar: "جولة المنتج", en: "Product tour" },
  featureDetailRelated: { ar: "مميزات مرتبطة", en: "Related features" }
};

function guideSection(widget: PublicPageWidget) {
  const config = asObject(widget.config);
  const preset = asObject(config.presentation).preset;
  return config.featureDetailLayout === "v2" &&
    typeof preset === "string" &&
    Object.hasOwn(guideLabels, preset)
    ? preset
    : undefined;
}

export function FeatureDetailComposition({
  blocks,
  collections,
  language,
  page,
  widgets
}: Readonly<
  Pick<RendererProps, "collections" | "language" | "page"> & {
    blocks: readonly ReactNode[];
    widgets: readonly PublicPageWidget[];
  }
>) {
  if (!widgets.some(guideSection)) return <>{blocks}</>;

  const segments: ReactNode[] = [];
  let guide: Array<{ widget: PublicPageWidget; block: ReactNode; preset: string }> = [];
  const flush = () => {
    if (!guide.length) return;
    const headings = guide.flatMap(({ widget, preset }) => {
      if (widget.status && widget.status !== "ACTIVE") return [];
      if (preset === "featureDetailRelated") {
        const ids = asObject(asObject(widget.config).featureDetail).relatedFeaturePageIds;
        if (
          !Array.isArray(ids) ||
          !collections.features.some(({ pageId }) => pageId !== page.id && ids.includes(pageId))
        )
          return [];
      }
      return [
        { id: `${widget.id}-heading`, label: guideLabels[preset]![language], level: 2 as const }
      ];
    });
    segments.push(
      <div className="feature-detail-guide" key={guide[0]!.widget.id}>
        {headings.length ? (
          <SectionTableOfContents
            className="feature-detail-guide__toc"
            headings={headings}
            label={language === "ar" ? "في هذه الصفحة" : "On this page"}
          />
        ) : null}
        <div className="feature-detail-guide__body">
          {guide.map(({ widget, block }) => (
            <Fragment key={widget.id}>{block}</Fragment>
          ))}
        </div>
      </div>
    );
    guide = [];
  };

  widgets.forEach((widget, index) => {
    const preset = guideSection(widget);
    if (preset && blocks[index]) {
      guide.push({ widget, block: blocks[index], preset });
    } else {
      if (blocks[index]) flush();
      segments.push(<Fragment key={widget.id}>{blocks[index]}</Fragment>);
    }
  });
  flush();
  return <>{segments}</>;
}
