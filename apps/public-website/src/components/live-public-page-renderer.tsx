import { Fragment } from "react";

import { localizedString } from "../lib/i18n";
import { buildPublicMediaMap } from "../lib/public-media";
import { buildPublicWidgetViewModel } from "../lib/widget-view-model";
import { isIsolatedPublicWidgetKey } from "../lib/widget-registry";
import { CustomCodeWidget } from "./custom-code/custom-code-widget";
import { FeatureDetailComposition } from "./feature-detail-composition";
import { MotionBoundaryController } from "./interaction/motion-boundary-controller.client";
import { LiveWidgetBlock } from "./widgets/live-widget-block";
import type { RendererProps } from "./widgets/widget-types";

export async function LivePublicPageRenderer({
  bootstrap,
  collections,
  language,
  privatePreview,
  page
}: Readonly<RendererProps & { privatePreview?: { documentNonce?: string } }>) {
  const widgets = page.widgets ?? [];
  if (widgets.length === 0) {
    return (
      <section className="section">
        <div className="container narrow">
          <h1>{localizedString(language, { ar: page.titleAr, en: page.titleEn })}</h1>
        </div>
      </section>
    );
  }

  const mediaById = buildPublicMediaMap([...bootstrap.media, ...collections.media]);
  const blocks = await Promise.all(
    widgets.map(async (widget) => {
      if (widget.status && widget.status !== "ACTIVE") return null;
      if (isIsolatedPublicWidgetKey(widget.widgetDefinition?.key)) {
        return (
          <CustomCodeWidget
            bootstrap={bootstrap}
            key={widget.id}
            language={language}
            mode={
              privatePreview
                ? {
                    kind: "composition",
                    documentNonce: privatePreview.documentNonce,
                    runtime: { executeJavaScript: false, instanceToken: crypto.randomUUID() }
                  }
                : { kind: "public" }
            }
            widget={widget}
          />
        );
      }

      const viewModel = buildPublicWidgetViewModel(widget, language);
      if (!viewModel) return null;
      const block = await LiveWidgetBlock({
        privatePreview: Boolean(privatePreview),
        bootstrap,
        collections,
        language,
        mediaById,
        page,
        widget: viewModel
      });
      return <Fragment key={widget.id}>{block}</Fragment>;
    })
  );

  return (
    <>
      <MotionBoundaryController pageKey={page.id} />
      <FeatureDetailComposition
        blocks={blocks}
        collections={collections}
        language={language}
        page={page}
        widgets={widgets}
      />
    </>
  );
}
