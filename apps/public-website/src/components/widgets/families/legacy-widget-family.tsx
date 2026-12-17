import { ArticleBody } from "../blog-detail/article-body";
import { ArticleHero } from "../blog-detail/article-hero";
import { LegacyWidget } from "../legacy-widgets";
import { BackgroundBoundary } from "../../ui/section-background";
import type { WidgetBlockProps } from "../widget-types";

export function LegacyWidgetFamily(props: Readonly<WidgetBlockProps>) {
  if (props.widget.presentation.dispatch !== "legacy") {
    throw new Error(`Invalid Legacy widget dispatch: ${props.widget.presentation.dispatch}`);
  }
  if (props.widget.key === "feature_guide") return <ArticleBody {...props} />;
  if (props.page.purpose === "BLOG_POST") {
    if (props.widget.key === "inner_hero") return <ArticleHero {...props} />;
    if (props.widget.key === "blog_post_content") return <ArticleBody {...props} />;
  }
  return (
    <BackgroundBoundary surface={props.widget.sectionBackground}>
      <LegacyWidget {...props} />
    </BackgroundBoundary>
  );
}
