import {
  buildCustomCodeDocument,
  validateCustomCodePolicy
} from "@taskedin/cms-page-builder-engine";
import {
  customCodePublicConfigSchema,
  customCodePublicContentSchema,
  customCodeWriteSchema
} from "@taskedin/shared-types-validation";
import { readSectionBackground } from "@taskedin/shared-types-validation/section-background";

import { projectCustomCodeTheme } from "../../lib/custom-code-theme";
import { asObject } from "../../lib/i18n";
import type {
  CustomCodePreviewRuntime,
  PublicBootstrap,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { BackgroundBoundary } from "../ui/section-background";
import { CustomCodeFrame } from "./custom-code-frame-island.client";
import type { CustomCodeDiagnostic } from "./custom-code-messages";
import styles from "./custom-code.module.css";

export type CustomCodeWidgetMode =
  | { kind: "public" }
  | { kind: "thumbnail" }
  | {
      kind: "composition";
      documentNonce?: string;
      runtime?: CustomCodePreviewRuntime;
      onDiagnostic?: (diagnostic: CustomCodeDiagnostic) => void;
    };

interface CustomCodeWidgetProps {
  bootstrap: PublicBootstrap;
  language: SupportedLanguage;
  mode: CustomCodeWidgetMode;
  widget: PublicPageWidget;
}

export function CustomCodeWidget(props: Readonly<CustomCodeWidgetProps>) {
  const surface = readSectionBackground(asObject(props.widget.config).sectionBackground);
  return (
    <BackgroundBoundary surface={surface}>
      <CustomCodeContent {...props} />
    </BackgroundBoundary>
  );
}

function CustomCodeContent({ bootstrap, language, mode, widget }: Readonly<CustomCodeWidgetProps>) {
  if (mode.kind === "thumbnail") {
    return (
      <section className={`${styles.section} ${styles.contained}`}>
        <div className={styles.placeholder} data-custom-code-thumbnail="true">
          <div>
            <span aria-hidden="true" className={styles.placeholderCode}>
              {"</>"}
            </span>
            <span>{language === "ar" ? "كود مخصص" : "Custom HTML / CSS / JavaScript"}</span>
          </div>
        </div>
      </section>
    );
  }

  const resolved =
    mode.kind === "public"
      ? resolvePublicFrame(widget, language)
      : resolvePreviewFrame(widget, language, mode.runtime, bootstrap, mode.documentNonce);
  if (!resolved) return <Unavailable language={language} />;

  const layoutClass = resolved.frame.layout === "full_bleed" ? styles.fullBleed : styles.contained;
  return (
    <section className={`${styles.section} ${layoutClass}`} data-custom-code-section={widget.id}>
      <CustomCodeFrame
        key={`${language}:${resolved.instanceToken}`}
        diagnosticsEnabled={mode.kind === "composition"}
        frame={resolved.frame}
        instanceToken={resolved.instanceToken}
        mode={mode.kind === "public" ? "public" : "preview"}
        onDiagnostic={mode.kind === "composition" ? mode.onDiagnostic : undefined}
        source={resolved.source}
        title={resolved.frameTitle}
        unavailableLabel={unavailableLabel(language)}
      />
    </section>
  );
}

function resolvePublicFrame(widget: PublicPageWidget, language: SupportedLanguage) {
  const content = customCodePublicContentSchema.safeParse(
    language === "ar" ? widget.contentAr : widget.contentEn
  );
  const config = customCodePublicConfigSchema.safeParse(widget.config);
  if (
    !content.success ||
    !config.success ||
    !content.data.frameTitle.trim() ||
    !isUuidV4(widget.id)
  ) {
    return null;
  }
  const query = new URLSearchParams({ language, instance: config.data.instanceToken });
  return {
    frame: config.data.frame,
    frameTitle: content.data.frameTitle,
    instanceToken: config.data.instanceToken,
    source: {
      kind: "url" as const,
      src: `/__sandbox/custom-code/${encodeURIComponent(widget.id)}?${query.toString()}`
    }
  };
}

function resolvePreviewFrame(
  widget: PublicPageWidget,
  language: SupportedLanguage,
  runtime: CustomCodePreviewRuntime | undefined,
  bootstrap: PublicBootstrap,
  documentNonce: string | undefined
) {
  // srcDoc inherits the renderer's CSP. The message token identifies the
  // sandbox instance and must never authorize script execution.
  if (!documentNonce || !/^[A-Za-z0-9_-]{16,128}$/u.test(documentNonce)) return null;
  const source = customCodeWriteSchema.safeParse({
    contentAr: widget.contentAr,
    contentEn: widget.contentEn,
    config: widget.config
  });
  if (!source.success || !validateCustomCodePolicy(source.data).success || !validRuntime(runtime)) {
    return null;
  }
  const content = language === "ar" ? source.data.contentAr : source.data.contentEn;
  return {
    frame: source.data.config.frame,
    frameTitle: content.frameTitle,
    instanceToken: runtime.instanceToken,
    source: {
      kind: "document" as const,
      srcDoc: buildCustomCodeDocument({
        language,
        direction: language === "ar" ? "rtl" : "ltr",
        content,
        config: source.data.config,
        executeJavaScript: runtime.executeJavaScript,
        nonce: documentNonce,
        instanceToken: runtime.instanceToken,
        themeTokens: projectCustomCodeTheme(bootstrap.theme, language),
        diagnosticsEnabled: true
      })
    }
  };
}

function validRuntime(
  value: CustomCodePreviewRuntime | undefined
): value is CustomCodePreviewRuntime {
  return Boolean(
    value && typeof value.executeJavaScript === "boolean" && isUuidV4(value.instanceToken)
  );
}

function isUuidV4(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function unavailableLabel(language: SupportedLanguage): string {
  return language === "ar" ? "المحتوى المخصص غير متاح" : "Custom content is unavailable";
}

function Unavailable({ language }: Readonly<{ language: SupportedLanguage }>) {
  return (
    <section className={`${styles.section} ${styles.contained}`}>
      <div className={styles.unavailable} data-custom-code-unavailable="true" role="status">
        {unavailableLabel(language)}
      </div>
    </section>
  );
}
