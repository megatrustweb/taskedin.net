"use client";

import type { PublicMedia } from "@taskedin/shared-types-validation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef } from "react";

import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { initializeCustomCodePreviewStates } from "./custom-code-preview-state";
import { PreviewCanvas } from "./preview-canvas";
import type { CompositionOwner, EditorLanguage, SectionEditorSubject } from "./types";

export function StandaloneCompositionPreview({
  backHref,
  backLabel,
  initialPreviewLanguage,
  media,
  owner,
  previewBaseUrl,
  sections,
  subtitle,
  title
}: Readonly<{
  backHref: string;
  backLabel: string;
  initialPreviewLanguage?: EditorLanguage;
  media: PublicMedia[];
  owner: CompositionOwner;
  previewBaseUrl: string;
  sections: SectionEditorSubject[];
  subtitle: string;
  title: string;
}>) {
  const { direction, t } = useOptionalAdminI18n();
  const boundaryRef = useRef<HTMLDivElement>(null);
  // The read-only route has no Run action. Each sandbox starts with authored scripts disabled.
  const customCodePreview = useMemo(() => initializeCustomCodePreviewStates(sections), [sections]);

  return (
    <div className="standalone-page-preview" data-admin-direction={direction} ref={boundaryRef}>
      <div className="standalone-page-preview__back">
        <Link href={backHref}>
          {direction === "rtl" ? (
            <ArrowRight aria-hidden size={17} />
          ) : (
            <ArrowLeft aria-hidden size={17} />
          )}{" "}
          {backLabel}
        </Link>
        <span>{t("pageBuilder.preview.protectedNotice")}</span>
      </div>
      <PreviewCanvas
        boundaryRef={boundaryRef}
        customCodePreview={customCodePreview}
        initialLanguage={initialPreviewLanguage}
        media={media}
        onSelect={() => undefined}
        owner={owner}
        previewBaseUrl={previewBaseUrl}
        sections={sections}
        selectedId=""
        subtitle={subtitle}
        title={title}
      />
    </div>
  );
}
