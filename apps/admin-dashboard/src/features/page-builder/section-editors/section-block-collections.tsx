"use client";

import { useContext, useState } from "react";

import {
  CollectionManager,
  collectionConfigCopy,
  type CollectionConfig
} from "../../../components/admin/collection-manager";
import { Button } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import {
  faqCategoryConfig,
  faqConfig,
  onboardingCategoryConfig,
  onboardingVideoConfig
} from "../../../lib/collection-configs";
import { hasPermission } from "../../../lib/rbac";
import { CompositionCollectionContext } from "../composition-editor/composition-collection-context";
import type { SectionEditorSubject } from "./types";

const blockCollections = {
  "faq_accordion:faqsDirectory": [faqConfig, faqCategoryConfig],
  "onboarding_videos:onboardingLibrary": [onboardingVideoConfig, onboardingCategoryConfig]
} as const;

type BlockCollection = keyof typeof blockCollections;

export function sectionBlockCollection(
  widget: SectionEditorSubject,
  currentPreset: string
): BlockCollection | null {
  if (widget.ownerKind !== "page") return null;
  const presentation = widget.config.presentation;
  if (
    typeof presentation !== "object" ||
    presentation === null ||
    Array.isArray(presentation) ||
    presentation.preset !== currentPreset
  ) {
    return null;
  }
  const key = `${widget.rendererKey}:${currentPreset}`;
  return Object.hasOwn(blockCollections, key) ? (key as BlockCollection) : null;
}

export function SectionBlockCollections({ collection }: Readonly<{ collection: BlockCollection }>) {
  const { staff } = useAuth();
  const i18n = useOptionalAdminI18n();
  const composition = useContext(CompositionCollectionContext);
  const [activeConfig, setActiveConfig] = useState<CollectionConfig | null>(null);
  if (!hasPermission(staff, "pages.read")) return null;

  return (
    <div className="stack">
      {blockCollections[collection].map((config) => (
        <Button
          aria-haspopup="dialog"
          data-collection-manager={collection}
          key={config.endpoint}
          onClick={() => setActiveConfig(config)}
          type="button"
          variant="secondary"
        >
          {collectionConfigCopy(config, i18n).title}
        </Button>
      ))}
      {activeConfig ? (
        <CollectionManager
          config={activeConfig}
          dialog={{
            canWrite: hasPermission(staff, "pages.write"),
            onClose: () => setActiveConfig(null),
            onDirtyChange: composition?.setDirtySource,
            onSaved: composition?.refreshPreview
          }}
          key={activeConfig.endpoint}
        />
      ) : null}
    </div>
  );
}
