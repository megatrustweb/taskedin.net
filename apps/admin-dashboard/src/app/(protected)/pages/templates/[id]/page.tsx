"use client";

import { useParams } from "next/navigation";

import { TemplateEditorPage } from "../../../../../features/page-builder/templates/template-editor-page";

// Edit the template's section snapshots independently of pages that already use them.
export default function TemplateEditorRoute() {
  const { id } = useParams<{ id: string }>();
  return <TemplateEditorPage templateId={id} />;
}
