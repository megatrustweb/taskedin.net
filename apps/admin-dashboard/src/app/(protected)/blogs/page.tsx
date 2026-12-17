import { PagesList } from "../../../features/page-builder/pages/pages-list";

// Limit the shared page list to posts. The blog index remains in the general page list.
export default function BlogsPage() {
  return <PagesList scope="blogs" />;
}
