"use client";

import { useParams } from "next/navigation";
import { PageEditorPage } from "../../../../features/page-builder/pages/page-editor-page";

// Open the feature page and reset the editor when navigation selects a different page ID.
export default function EditorialPageRoute() {
  const { id } = useParams<{ id: string }>();
  return <PageEditorPage key={id} pageId={id} scope="features" />;
}
