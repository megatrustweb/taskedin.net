import type { FeatureDetailLayout, PublicMedia } from "@taskedin/shared-types-validation";
import type { ReactNode, Ref } from "react";

import type { CmsPageSection } from "../../../lib/types";
import type { PageBuilderApi } from "../api";
import type {
  BlockDefinition,
  PageBuilderJsonObject,
  PageBuilderStatus,
  PageCompositionMode,
  PagePurpose,
  PageStatus,
  SectionHistoryInput,
  SectionHistoryResult
} from "../types";
import type { AdminEditorIssue } from "../../editor-safety/editor-issues";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";

export type {
  CustomCodePreviewCommand,
  CustomCodePreviewState,
  CustomCodePreviewStates
} from "./custom-code-preview-state";

export type EditorLanguage = "ar" | "en";
export type SectionEditorTab = "content" | "style" | "advanced";
export type LoadBlockDefinition = (id: string) => Promise<BlockDefinition>;
export type PickerBlockSource = Pick<PageBuilderApi, "listBlocks" | "block">;

export interface SectionEditorValue {
  contentAr: PageBuilderJsonObject;
  contentEn: PageBuilderJsonObject;
  config: PageBuilderJsonObject;
  status: PageBuilderStatus;
}

export interface SectionEditorSubject extends SectionEditorValue {
  pageSource?: CmsPageSection;
  stagedSource?: { id: string; revision: number; sectionId: string };
  id: string;
  ownerId: string;
  ownerKind?: "page" | "block" | "template";
  pagePurpose?: PagePurpose;
  blockDefinitionId: string;
  blockKey: string;
  blockNameAr: string;
  blockNameEn: string;
  category: string;
  rendererDefinitionId: string;
  rendererKey: string;
  rendererSchema?: PageBuilderJsonObject;
  ordering: number;
  version: number;
  isRequired?: boolean;
  sourceTemplateId?: string | null;
  sourceTemplateSectionId?: string | null;
}

export interface BlockOption {
  id: string;
  key: string;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  styleKey?: string;
  nameAr: string;
  nameEn: string;
  category: string;
  rendererKey: string;
}

export interface CompositionOwner {
  id: string;
  titleAr: string;
  titleEn: string;
  slugAr?: string;
  slugEn?: string;
  purpose?: PagePurpose | null;
  status: PageStatus | PageBuilderStatus;
  compositionMode?: PageCompositionMode;
  version: number;
  templateNameEn?: string;
  templateNameAr?: string;
  [key: string]: unknown;
}

export interface CompositionCapabilities {
  add: boolean;
  delete: boolean;
  duplicate: boolean;
  reorder: boolean;
  visibility: boolean;
  applyTemplate: boolean;
}

export type StructuralAction = keyof CompositionCapabilities;

export interface CompositionState {
  // The saved composition remains intact until the page's explicit Save.
  structureBase?: SectionEditorSubject[];
  sections: SectionEditorSubject[];
  drafts: Record<string, SectionEditorValue>;
  selectedId: string;
}

export interface SectionDraft {
  section: SectionEditorSubject;
  value: SectionEditorValue;
}

export interface CompositionDraftHandle {
  readonly language: EditorLanguage;
  rows?: SectionEditorSubject[];
  stage?: (sections: SectionEditorSubject[], preferred: string) => void;
  structure?: {
    base: SectionEditorSubject[];
    sections: SectionEditorSubject[];
    accept: (result?: SectionHistoryResult) => void;
  };
  pending: readonly SectionDraft[];
  acknowledge: (saved: readonly SectionDraft[]) => void;
}

export interface CompositionMutationCallbacks {
  onRestoreStructure?: (input: SectionHistoryInput) => Promise<SectionHistoryResult>;
  onAdd?: (blockDefinitionId: string, layout?: FeatureDetailLayout) => Promise<void>;
  onAddMany?: (
    blockDefinitionIds: string[],
    layouts?: ReadonlyMap<string, FeatureDetailLayout>
  ) => Promise<void>;
  onAddBefore?: (
    blockDefinitionId: string,
    beforeSectionId: string,
    layout?: FeatureDetailLayout
  ) => Promise<void>;
  onDelete?: (section: SectionEditorSubject) => Promise<void>;
  onDuplicate?: (section: SectionEditorSubject) => Promise<void>;
  onReorder?: (sections: Array<{ id: string; ordering: number }>) => Promise<void>;
  onSave?: (section: SectionEditorSubject, value: SectionEditorValue) => Promise<void>;
  onVisibilityChange?: (section: SectionEditorSubject, visible: boolean) => Promise<void>;
  onApplyTemplate?: (templateId: string, mode: "REPLACE" | "APPEND") => Promise<void>;
}

export interface CompositionEditorProps extends CompositionMutationCallbacks {
  pageSave?: {
    kind?: "template" | "page";
    draftsRef: Ref<CompositionDraftHandle>;
    footer: ReactNode;
  };
  owner: CompositionOwner;
  sections: SectionEditorSubject[];
  blockOptions: BlockOption[];
  capabilities: CompositionCapabilities;
  previewBaseUrl: string;
  previewMedia: PublicMedia[];
  blockSource?: PickerBlockSource;
  title?: string;
  sectionNoun?: string;
  emptyMessage?: string;
  defaultNotice?: string;
  dismissibleNotice?: boolean;
  initialSidebarMode?: "sections" | "inspector";
  showInspectorBack?: boolean;
  issues?: readonly AdminEditorIssue[];
  issueRequest?: { issue: AdminEditorIssue; token: number };
  onDirtySectionsChange?: (sources: readonly EditorDirtySource[]) => void;
}

export interface PreviewWidgetLayout {
  height: number;
  top: number;
}
