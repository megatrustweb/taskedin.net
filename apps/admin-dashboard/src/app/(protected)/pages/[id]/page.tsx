"use client";

import { useParams } from "next/navigation";

import { PageEditorPage } from "../../../../features/page-builder/pages/page-editor-page";

// Resolve the selected page's metadata and section composition in the general editor.
export default function PageEditorRoute() {
  const { id } = useParams<{ id: string }>();
  return <PageEditorPage pageId={id} />;
}
