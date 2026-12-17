import { TaxonomyManager } from "../../../../features/page-builder/taxonomy/taxonomy-manager";
import { blogCategoryConfig } from "../../../../lib/collection-configs";

// Post associations determine category usage. Editing requires blog write access.
export default function EditorialTaxonomyRoute() {
  return (
    <TaxonomyManager config={blogCategoryConfig} relation="posts" writePermission="blog.write" />
  );
}
