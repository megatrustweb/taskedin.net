import type { JsonValue } from "../../../lib/types";
import type { CmsExternalLinkType } from "../../../components/cta/use-cms-destination-options";
import type {
  SectionEditorSubject,
  SectionEditorTab,
  SectionEditorValue
} from "../composition-editor/types";
import type {
  CustomCodePreviewCommand,
  CustomCodePreviewState
} from "../composition-editor/custom-code-preview-state";
import type { AdminEditorIssue } from "../../editor-safety/editor-issues";

export type { SectionEditorSubject, SectionEditorTab, SectionEditorValue };

export type WidgetEditorValue = SectionEditorValue;
export type WidgetEditorTab = SectionEditorTab;

export interface WidgetEditorProps {
  widget: SectionEditorSubject;
  value: WidgetEditorValue;
  onChange: (value: WidgetEditorValue) => void;
  activeTab?: WidgetEditorTab;
  issues?: readonly AdminEditorIssue[];
  customCodeDiagnostics?: string[];
  customCodePreview?: CustomCodePreviewState;
  onCustomCodePreviewCommand?: (
    command: Exclude<CustomCodePreviewCommand, "reset_to_saved">
  ) => void;
  onResetToSaved?: () => void;
}

export interface FieldConfig {
  defaultValue?: JsonValue;
  localizedDefault?: Readonly<Record<"ar" | "en", string>>;
  excludePresets?: readonly string[];
  key: string;
  label: string;
  kind:
    | "text"
    | "textarea"
    | "formattedText"
    | "richText"
    | "media"
    | "boolean"
    | "number"
    | "billingPeriod"
    | "faqCategory"
    | "contactLinks"
    | "json"
    | "cta"
    | "externalLink";
  externalLinkTypes?: readonly CmsExternalLinkType[];
  labelKey?: string;
  destination?: {
    externalLinkKey: string;
    legacyLinkKeys?: readonly string[];
    linkKey: string;
    pageIdKey: string;
  };
  max?: number;
  min?: number;
  presets?: readonly string[];
  step?: number;
  target?: "content" | "config";
  tab?: "content" | "advanced";
}

export interface WidgetConfig {
  title: string;
  fields: FieldConfig[];
  repeatedJson?: string[];
}
