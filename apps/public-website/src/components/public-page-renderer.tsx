import { languageDirection, localizedString } from "../lib/i18n";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import { Copy, Eye, EyeOff, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { buildPublicMediaMap } from "../lib/public-media";
import type { CustomCodePreviewRuntime, PublicPageWidget, SupportedLanguage } from "../lib/types";
import { buildPublicWidgetViewModel } from "../lib/widget-view-model";
import { isIsolatedPublicWidgetKey } from "../lib/widget-registry";
import { CustomCodeWidget } from "./custom-code/custom-code-widget";
import { FeatureDetailComposition } from "./feature-detail-composition";
import type { CustomCodeDiagnostic } from "./custom-code/custom-code-messages";
import { WidgetBlock } from "./widgets/widget-block";
import type { RendererProps } from "./widgets/widget-types";

type PublicPageRendererPreview =
  | {
      kind: "thumbnail";
      media?: PublicMedia[];
    }
  | {
      adminLocale?: SupportedLanguage;
      documentNonce?: string;
      kind: "composition";
      media?: PublicMedia[];
      selectedWidgetId?: string;
      capabilities?: {
        add: boolean;
        delete: boolean;
        duplicate: boolean;
        reorder: boolean;
        visibility: boolean;
      };
      onCustomCodeDiagnostic?: (
        sectionId: string,
        instanceToken: string,
        diagnostic: CustomCodeDiagnostic
      ) => void;
    };

interface PublicPageRendererProps extends RendererProps {
  preview?: PublicPageRendererPreview;
}

const previewLabels = {
  ar: {
    addBefore: "إضافة قسم قبله",
    delete: "حذف القسم",
    drag: "سحب القسم",
    duplicate: "تكرار القسم",
    edit: "تعديل القسم",
    hidden: "مخفي عن الموقع",
    hide: "إخفاء القسم",
    show: "إظهار القسم"
  },
  en: {
    addBefore: "Add Section before",
    delete: "Delete Section",
    drag: "Drag Section",
    duplicate: "Duplicate Section",
    edit: "Edit Section",
    hidden: "Hidden from website",
    hide: "Hide Section",
    show: "Show Section"
  }
} as const;

export function PublicPageRenderer({
  bootstrap,
  collections,
  language,
  page,
  preview
}: PublicPageRendererProps) {
  const widgets = page.widgets ?? [];
  if (widgets.length === 0) {
    return (
      <section className="section">
        <div className="container narrow">
          <h1>{localizedString(language, { ar: page.titleAr, en: page.titleEn })}</h1>
        </div>
      </section>
    );
  }

  const mediaById = buildPublicMediaMap([
    ...bootstrap.media,
    ...collections.media,
    ...(preview?.media ?? [])
  ]);

  const blocks = widgets.map((widget) => {
    const hiddenFromWebsite = Boolean(widget.status && widget.status !== "ACTIVE");
    if (!preview && hiddenFromWebsite) return null;
    const runtime =
      preview?.kind === "composition"
        ? (
            widget as PublicPageWidget & {
              customCodePreview?: CustomCodePreviewRuntime;
            }
          ).customCodePreview
        : undefined;
    const block = isIsolatedPublicWidgetKey(widget.widgetDefinition?.key) ? (
      <CustomCodeWidget
        key={widget.id}
        bootstrap={bootstrap}
        language={language}
        mode={
          preview?.kind === "thumbnail"
            ? { kind: "thumbnail" }
            : preview?.kind === "composition"
              ? {
                  kind: "composition",
                  documentNonce: preview.documentNonce,
                  runtime,
                  onDiagnostic: runtime
                    ? (diagnostic) =>
                        preview.onCustomCodeDiagnostic?.(
                          widget.id,
                          runtime.instanceToken,
                          diagnostic
                        )
                    : undefined
                }
              : { kind: "public" }
        }
        widget={widget}
      />
    ) : (
      <NormalizedWidgetBlock
        bootstrap={bootstrap}
        collections={collections}
        editorPreview={Boolean(preview)}
        key={widget.id}
        language={language}
        mediaById={mediaById}
        page={page}
        widget={widget}
      />
    );
    const adminLocale =
      preview?.kind === "composition" ? (preview.adminLocale ?? language) : language;
    const labels = previewLabels[adminLocale];
    return preview?.kind === "composition" ? (
      <div
        className={`admin-preview-widget-boundary${preview.selectedWidgetId === widget.id ? " is-selected" : ""}${hiddenFromWebsite ? " is-hidden" : ""}`}
        data-page-widget-id={widget.id}
        key={widget.id}
      >
        {block}
        <div
          className="admin-preview-widget-boundary__actions"
          role="toolbar"
          dir={languageDirection(adminLocale)}
          lang={adminLocale}
        >
          {preview.capabilities?.add ? (
            <button aria-label={labels.addBefore} data-preview-action="add-before" type="button">
              <Plus aria-hidden size={19} />
            </button>
          ) : null}
          <button aria-label={labels.edit} data-preview-action="edit" type="button">
            <Pencil aria-hidden size={19} />
          </button>
          {preview.capabilities?.duplicate ? (
            <button aria-label={labels.duplicate} data-preview-action="duplicate" type="button">
              <Copy aria-hidden size={19} />
            </button>
          ) : null}
          {preview.capabilities?.visibility ? (
            <button
              aria-label={hiddenFromWebsite ? labels.show : labels.hide}
              data-preview-action="visibility"
              type="button"
            >
              {hiddenFromWebsite ? <Eye aria-hidden size={19} /> : <EyeOff aria-hidden size={19} />}
            </button>
          ) : null}
          {preview.capabilities?.delete ? (
            <button aria-label={labels.delete} data-preview-action="delete" type="button">
              <Trash2 aria-hidden size={19} />
            </button>
          ) : null}
          {preview.capabilities?.reorder ? (
            <button
              aria-label={labels.drag}
              data-preview-drag="true"
              aria-pressed="false"
              aria-keyshortcuts="Space Enter ArrowUp ArrowDown Escape"
              type="button"
            >
              <GripVertical aria-hidden size={19} />
            </button>
          ) : null}
        </div>
        {hiddenFromWebsite ? (
          <span
            aria-hidden="true"
            className="admin-preview-widget-boundary__hidden-layer"
            dir={languageDirection(adminLocale)}
            lang={adminLocale}
          >
            <span>{labels.hidden}</span>
          </span>
        ) : null}
      </div>
    ) : (
      block
    );
  });
  return (
    <FeatureDetailComposition
      blocks={blocks}
      collections={collections}
      language={language}
      page={page}
      widgets={widgets}
    />
  );
}

function NormalizedWidgetBlock({
  widget,
  ...rendererProps
}: RendererProps & {
  mediaById: ReturnType<typeof buildPublicMediaMap>;
  widget: PublicPageWidget;
}) {
  const viewModel = buildPublicWidgetViewModel(widget, rendererProps.language);
  return viewModel ? <WidgetBlock {...rendererProps} widget={viewModel} /> : null;
}
