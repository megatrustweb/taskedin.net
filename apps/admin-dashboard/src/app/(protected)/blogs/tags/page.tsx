import { TaxonomyManager } from "../../../../features/page-builder/taxonomy/taxonomy-manager";
import { blogTagConfig } from "../../../../lib/collection-configs";

// Use post references when checking tag usage in the blog taxonomy editor.
export default function EditorialTaxonomyRoute() {
  return <TaxonomyManager config={blogTagConfig} relation="posts" writePermission="blog.write" />;
}
