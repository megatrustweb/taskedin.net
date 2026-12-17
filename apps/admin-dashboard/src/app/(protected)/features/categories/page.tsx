import { TaxonomyManager } from "../../../../features/page-builder/taxonomy/taxonomy-manager";
import { featureCategoryConfig } from "../../../../lib/collection-configs";

// Feature references and the features.write permission govern category changes.
export default function EditorialTaxonomyRoute() {
  return (
    <TaxonomyManager
      config={featureCategoryConfig}
      relation="features"
      writePermission="features.write"
    />
  );
}
