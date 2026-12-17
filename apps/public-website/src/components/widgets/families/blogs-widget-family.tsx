import { BlogsIndexWidget } from "../blogs-index-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function BlogsWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "blogs") {
    throw new Error(`Invalid Blogs widget dispatch: ${presentation.dispatch}`);
  }
  return <BlogsIndexWidget {...props} presentation={presentation.value} />;
}
