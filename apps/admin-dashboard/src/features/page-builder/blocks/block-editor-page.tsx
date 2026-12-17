"use client";

import { useTrustedPreviewOrigin } from "../composition-editor/preview-origin";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useSnackbar } from "../../../components/snackbar-provider";
import { AdminContentSkeleton } from "../../../components/shell/admin-content-skeleton";
import { ErrorState, LinkButton, PageHeading } from "../../../components/ui";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { EditorErrorSummary } from "../../editor-safety/editor-error-summary";
import type { AdminEditorFailure, AdminEditorIssue } from "../../editor-safety/editor-issues";
import { UnsavedChangesDialog } from "../../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../../editor-safety/use-editor-navigation-guard";
import { useAuth } from "../../../lib/auth-context";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { CompositionEditor } from "../composition-editor/composition-editor";
import { blockDefaultsCapabilities } from "../composition-editor/composition-state";
import { blockPreviewPurpose } from "../composition-editor/preview-context";
import type {
  CompositionOwner,
  SectionEditorSubject,
  SectionEditorValue
} from "../composition-editor/types";
import type { BlockDefinition } from "../types";
import { localizedBlockName } from "../page-builder-localization";
import { mapBlockEditorFailure } from "./block-editor-validation";
import { BlockDescription, BlockLabels } from "./block-metadata";
import { BlockUsageCounts, useBlockUsage, type BlockUsageActions } from "./block-usage";

export function mergeBlockDirtySources(
  sources: readonly EditorDirtySource[]
): readonly EditorDirtySource[] {
  return sources;
}

export function BlockEditorPage({ blockId }: Readonly<{ blockId: string }>) {
  const { api } = useAuth();
  const { usageActions, usageDialog } = useBlockUsage();
  const { notify } = useSnackbar();
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const [block, setBlock] = useState<BlockDefinition | null>(null);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failure, setFailure] = useState<AdminEditorFailure | null>(null);
  const [issueRequest, setIssueRequest] = useState<{
    issue: AdminEditorIssue;
    token: number;
  } | null>(null);
  const issueTokenRef = useRef(0);
  const [dirtySources, setDirtySources] = useState<readonly EditorDirtySource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigationGuard = useEditorNavigationGuard(mergeBlockDirtySources(dirtySources));

  useEffect(() => {
    let active = true;
    void api.pageBuilder
      .block(blockId)
      .then((nextBlock) => {
        if (!active) return;
        setBlock(nextBlock);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setLoadError(
          localizeAdminError(loadError, translator, "pageBuilder.blocks.defaults.error")
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, blockId]);

  if (isLoading) return <AdminContentSkeleton variant="block-editor" />;
  if (!block) return <ErrorState message={loadError ?? t("pageBuilder.blocks.notFound")} />;

  function requestIssue(issue: AdminEditorIssue) {
    issueTokenRef.current += 1;
    setIssueRequest({ issue, token: issueTokenRef.current });
  }

  function showFailure(nextFailure: AdminEditorFailure) {
    setFailure(nextFailure);
    const first = nextFailure.issues[0];
    if (first) requestIssue(first);
  }

  return (
    <>
      <BlockDefaultsEditor
        block={block}
        usageActions={usageActions}
        failure={failure}
        issueRequest={issueRequest}
        onDirtySectionsChange={setDirtySources}
        onIssue={requestIssue}
        onSave={async (value) => {
          try {
            setFailure(null);
            const updated = await api.pageBuilder.updateBlockDefaults(block.id, {
              contentAr: value.contentAr,
              contentEn: value.contentEn,
              config: value.config,
              expectedVersion: block.version
            });
            setBlock(updated);
            notify({
              title: t("pageBuilder.blocks.defaults.saved.title"),
              message: t("pageBuilder.blocks.defaults.saved.message"),
              tone: "success"
            });
          } catch (saveError) {
            const nextFailure = mapBlockEditorFailure(
              saveError,
              blockDefaultSection(block),
              translator
            );
            showFailure(nextFailure);
            notify({
              title: nextFailure.title,
              message: nextFailure.message,
              tone: "error"
            });
            throw saveError;
          }
        }}
        previewBaseUrl={previewBaseUrl}
      />
      {usageDialog}
      {navigationGuard.dialogProps ? (
        <UnsavedChangesDialog {...navigationGuard.dialogProps} />
      ) : null}
    </>
  );
}

export function BlockDefaultsEditor({
  block,
  usageActions,
  failure,
  issueRequest,
  onDirtySectionsChange,
  onIssue,
  onSave,
  previewBaseUrl
}: Readonly<{
  block: BlockDefinition;
  usageActions?: BlockUsageActions;
  failure?: AdminEditorFailure | null;
  issueRequest?: { issue: AdminEditorIssue; token: number } | null;
  onDirtySectionsChange?: (sources: readonly EditorDirtySource[]) => void;
  onIssue?: (issue: AdminEditorIssue) => void;
  onSave: (value: SectionEditorValue) => Promise<void>;
  previewBaseUrl: string;
}>) {
  const { locale, t } = useOptionalAdminI18n();
  return (
    <div className="block-default-editor">
      <PageHeading
        actions={
          <LinkButton href="/pages/blocks" variant="secondary">
            <ArrowLeft aria-hidden size={17} /> {t("pageBuilder.actions.backToBlocks")}
          </LinkButton>
        }
        description={t("pageBuilder.blocks.defaults.description")}
        title={localizedBlockName(block, locale)}
      />
      {failure ? (
        <EditorErrorSummary failure={failure} onIssue={onIssue ?? (() => undefined)} />
      ) : null}
      <section aria-labelledby="block-identity-title" className="panel block-identity-panel">
        <div>
          <h2 id="block-identity-title">{t("pageBuilder.blocks.codeOwned.title")}</h2>
          <p>{t("pageBuilder.blocks.codeOwned.description")}</p>
        </div>
        <div className="row">
          <BlockLabels block={block} />
          <BlockDescription block={block} />
        </div>
        <dl>
          <div>
            <dt>{t("pageBuilder.blocks.key")}</dt>
            <dd>
              <code>{block.key}</code>
            </dd>
          </div>
          <div>
            <dt>{t("pageBuilder.blocks.style")}</dt>
            <dd>
              <code>{block.styleKey}</code>
            </dd>
          </div>
          <div>
            <dt>{t("pageBuilder.blocks.renderer")}</dt>
            <dd>
              <code>{block.renderer.key}</code>
              <small>{block.renderer.id}</small>
            </dd>
          </div>
          <div>
            <dt>{t("pageBuilder.blocks.usage")}</dt>
            <dd>
              <BlockUsageCounts block={block} actions={usageActions} />
            </dd>
          </div>
        </dl>
      </section>
      <CompositionEditor
        blockOptions={[]}
        capabilities={blockDefaultsCapabilities}
        defaultNotice={t("pageBuilder.blocks.defaults.futureNotice")}
        dismissibleNotice
        initialSidebarMode="inspector"
        issues={failure?.issues ?? []}
        issueRequest={issueRequest ?? undefined}
        onDirtySectionsChange={onDirtySectionsChange}
        onSave={async (_section, value) => onSave(value)}
        owner={blockDefaultOwner(block)}
        previewBaseUrl={previewBaseUrl}
        previewMedia={block.previewMedia}
        sections={[blockDefaultSection(block)]}
        showInspectorBack={false}
        title={t("pageBuilder.blocks.defaults.title")}
      />
    </div>
  );
}

export function blockDefaultSection(block: BlockDefinition): SectionEditorSubject {
  return {
    id: `${block.id}-defaults`,
    ownerId: block.id,
    ownerKind: "block",
    pagePurpose: blockPreviewPurpose(block.key),
    blockDefinitionId: block.id,
    blockKey: block.key,
    blockNameAr: block.nameAr,
    blockNameEn: block.nameEn,
    category: block.category,
    rendererDefinitionId: block.renderer.id,
    rendererKey: block.renderer.key,
    rendererSchema: block.renderer.schema,
    contentAr: block.defaultContentAr,
    contentEn: block.defaultContentEn,
    config: block.defaultConfig ?? {},
    ordering: 0,
    status: block.status,
    version: block.version
  };
}

export function blockDefaultOwner(block: BlockDefinition): CompositionOwner {
  return {
    id: block.id,
    purpose: blockPreviewPurpose(block.key),
    titleAr: block.nameAr,
    titleEn: block.nameEn,
    status: block.status,
    version: block.version
  };
}
