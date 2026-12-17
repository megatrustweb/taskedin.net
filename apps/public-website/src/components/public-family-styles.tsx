import { buildPublicWidgetViewModel } from "../lib/widget-view-model";
import type { PublicPage, PublicPageWidget, SupportedLanguage } from "../lib/types";
import { PUBLIC_STYLE_ASSETS, type PublicStyleFamily } from "../lib/public-style-assets.generated";

const publicStyleFamilyOrder = Object.keys(PUBLIC_STYLE_ASSETS) as PublicStyleFamily[];

type StyleContext = Readonly<{
  includeInactive?: boolean;
  language: SupportedLanguage;
  purpose?: PublicPage["purpose"];
  widgets: PublicPageWidget[];
}>;

export function publicStyleFamilies({
  includeInactive = false,
  language,
  purpose,
  widgets
}: StyleContext) {
  const required = new Set<PublicStyleFamily>();
  for (const widget of widgets) {
    if (!includeInactive && widget.status && widget.status !== "ACTIVE") continue;
    const viewModel = buildPublicWidgetViewModel(widget, language, { reportUnknown: false });
    if (!viewModel) continue;
    const family = viewModel.presentation.dispatch;
    if (
      family === "legacy" &&
      (viewModel.key === "feature_guide" ||
        (purpose === "BLOG_POST" &&
          (viewModel.key === "inner_hero" || viewModel.key === "blog_post_content")))
    ) {
      required.add("blog-detail");
      if (viewModel.key === "feature_guide") required.add("feature-guide");
    }
    if (family in PUBLIC_STYLE_ASSETS) required.add(family as PublicStyleFamily);
  }
  return publicStyleFamilyOrder.filter((family) => required.has(family));
}

export function PublicFamilyStyles(context: StyleContext) {
  const families = publicStyleFamilies(context);
  return (
    <>
      {families.map((family) => (
        <link
          href={PUBLIC_STYLE_ASSETS[family]}
          key={family}
          precedence="public-family"
          rel="stylesheet"
        />
      ))}
    </>
  );
}
