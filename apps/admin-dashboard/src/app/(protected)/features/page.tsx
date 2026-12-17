import { PagesList } from "../../../features/page-builder/pages/pages-list";

// Show feature detail pages here while the features index stays in the general page list.
export default function FeaturesPage() {
  return <PagesList scope="features" />;
}
