"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { AdminContentSkeleton } from "../../../../../components/shell/admin-content-skeleton";
import { TemplateEditorPage } from "../../../../../features/page-builder/templates/template-editor-page";

// The duplicate query parameter seeds a new template from an existing preset.
export default function NewTemplateRoute() {
  return (
    <Suspense fallback={<AdminContentSkeleton variant="template-form" />}>
      <NewTemplateContent />
    </Suspense>
  );
}

// Read the query inside Suspense so the form skeleton can render first.
function NewTemplateContent() {
  const duplicateSourceId = useSearchParams().get("duplicate") ?? undefined;
  return <TemplateEditorPage duplicateSourceId={duplicateSourceId} />;
}
