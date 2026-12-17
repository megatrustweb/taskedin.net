"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ErrorState, LoadingState } from "../../../../../../components/ui";
import {
  blockDefaultOwner,
  blockDefaultSection
} from "../../../../../../features/page-builder/blocks/block-editor-page";
import { useTrustedPreviewOrigin } from "../../../../../../features/page-builder/composition-editor/preview-origin";
import { StandaloneCompositionPreview } from "../../../../../../features/page-builder/composition-editor/standalone-composition-preview";
import type { BlockDefinition } from "../../../../../../features/page-builder/types";
import { useAuth } from "../../../../../../lib/auth-context";
import { useOptionalAdminI18n } from "../../../../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../../../../i18n/admin-errors";
import {
  localizedBlockName,
  pageBuilderStatusLabel
} from "../../../../../../features/page-builder/page-builder-localization";

// Adapt the saved block defaults to a single section so the page renderer can preview them.
export default function ProtectedBlockPreview() {
  const { api } = useAuth();
  const translator = useOptionalAdminI18n();
  const { locale, plural, t } = translator;
  const params = useParams<{ id: string }>();
  const [block, setBlock] = useState<BlockDefinition | null>(null);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api.pageBuilder
      .block(params.id)
      .then((nextBlock) => {
        if (!active) return;
        setBlock(nextBlock);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(localizeAdminError(loadError, translator, "pageBuilder.protected.block.error"));
      });
    return () => {
      active = false;
    };
  }, [api, params.id]);

  if (error) return <ErrorState message={error} />;
  if (!block) return <LoadingState label={t("pageBuilder.protected.block.loading")} />;

  return (
    <StandaloneCompositionPreview
      backHref={`/pages/blocks/${block.id}`}
      backLabel={t("pageBuilder.actions.backToBlockEditor")}
      media={block.previewMedia}
      owner={blockDefaultOwner(block)}
      previewBaseUrl={previewBaseUrl}
      sections={[blockDefaultSection(block)]}
      subtitle={plural("pageBuilder.composition.subtitle", 1, {
        owner: pageBuilderStatusLabel(block.status, translator)
      })}
      title={localizedBlockName(block, locale)}
    />
  );
}
