"use client";

import { CUSTOM_CODE_RENDERER_KEY } from "@taskedin/shared-types-validation";

import { WidgetStyleEditor } from "../../../components/widgets/widget-style-editor";
import { InitialFieldLanguage } from "../../../components/localized-field";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { BlogArticleEditor, BlogHeroEditor } from "./article/blog-article-editor";
import { CustomCodeEditor } from "./custom-code/custom-code-editor";
import { JsonWidgetEditor } from "./families/base-fields";
import {
  getConfiguredFieldValue,
  getWidgetEditorConfig,
  getWidgetEditorFields,
  getWidgetEditorTabs,
  hasStructuredWidgetEditor,
  isBlogPostHero,
  widgetEditorConfigs
} from "./registry-core";
import { StructuredSectionEditor } from "./structured-section-editor";
import { SectionImages, useSectionImages } from "../composition-editor/localized-image-control";
import type {
  SectionEditorSubject,
  SectionEditorTab,
  SectionEditorValue,
  WidgetEditorProps
} from "./types";
import type { CustomCodePreviewState } from "../composition-editor/custom-code-preview-state";

export {
  getConfiguredFieldValue,
  getWidgetEditorConfig,
  getWidgetEditorFields,
  getWidgetEditorTabs,
  hasStructuredWidgetEditor,
  widgetEditorConfigs
};

export type {
  FieldConfig,
  WidgetConfig,
  WidgetEditorProps,
  WidgetEditorTab,
  WidgetEditorValue
} from "./types";

export function WidgetEditorRegistry(props: WidgetEditorProps) {
  const { locale } = useOptionalAdminI18n();
  const images = useSectionImages(props.value, props.onChange);
  return (
    <InitialFieldLanguage.Provider value={locale}>
      <SectionImages.Provider value={images.context}>
        <WidgetEditor key={props.widget.id} {...props} onChange={images.onChange} />
      </SectionImages.Provider>
    </InitialFieldLanguage.Provider>
  );
}

function WidgetEditor(props: WidgetEditorProps) {
  const key = props.widget.rendererKey;
  const config = getWidgetEditorConfig(key);
  const activeTab = props.activeTab ?? "content";
  if (activeTab === "style") return <WidgetStyleEditor {...props} />;
  if (key === CUSTOM_CODE_RENDERER_KEY) {
    return <CustomCodeEditor {...props} activeTab={activeTab} />;
  }
  if (key === "blog_post_content" || key === "feature_guide")
    return <BlogArticleEditor key={props.widget.id} {...props} />;
  if (isBlogPostHero(props.widget)) return <BlogHeroEditor key={props.widget.id} {...props} />;
  if (!config) return <JsonWidgetEditor {...props} activeTab={activeTab} />;
  return <StructuredSectionEditor activeTab={activeTab} config={config} {...props} />;
}

export function SectionEditorRegistry({
  activeTab,
  customCodeDiagnostics,
  customCodePreview,
  issues,
  onChange,
  onCustomCodePreviewCommand,
  onResetToSaved,
  subject,
  value
}: Readonly<{
  activeTab: SectionEditorTab;
  customCodeDiagnostics?: string[];
  customCodePreview?: CustomCodePreviewState;
  issues?: WidgetEditorProps["issues"];
  onChange: (value: SectionEditorValue) => void;
  onCustomCodePreviewCommand?: WidgetEditorProps["onCustomCodePreviewCommand"];
  onResetToSaved?: () => void;
  subject: SectionEditorSubject;
  value: SectionEditorValue;
}>) {
  return (
    <WidgetEditorRegistry
      activeTab={activeTab}
      customCodeDiagnostics={
        subject.rendererKey === "custom_code" ? customCodeDiagnostics : undefined
      }
      customCodePreview={subject.rendererKey === "custom_code" ? customCodePreview : undefined}
      issues={issues}
      onChange={onChange}
      onCustomCodePreviewCommand={
        subject.rendererKey === "custom_code" ? onCustomCodePreviewCommand : undefined
      }
      onResetToSaved={subject.rendererKey === "custom_code" ? onResetToSaved : undefined}
      value={value}
      widget={subject}
    />
  );
}

export function getSectionEditorTabs(subject: SectionEditorSubject): SectionEditorTab[] {
  return getWidgetEditorTabs(subject);
}
