"use client";

import { useParams } from "next/navigation";
import { PageEditorPage } from "../../../../features/page-builder/pages/page-editor-page";

// Blog URLs carry the page ID. Key the editor by that ID to isolate each article's draft.
export default function EditorialPageRoute() {
  const { id } = useParams<{ id: string }>();
  return <PageEditorPage key={id} pageId={id} scope="blogs" />;
}
