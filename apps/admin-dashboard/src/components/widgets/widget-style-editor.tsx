"use client";

import {
  isPublicPresentationWidgetKey,
  publicPresentationAlignments,
  publicPresentationDensities,
  publicPresentationHeadingScales,
  publicSectionMotions,
  publicWindowClasses
} from "@taskedin/shared-types-validation";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { JsonObject, JsonValue } from "../../lib/types";
import { Field, SelectInput, TextInput } from "../ui";
import type { WidgetEditorProps } from "../../features/page-builder/section-editors/registry";
import { localizedWidgetOption } from "../../features/page-builder/section-editors/widget-localization";
import { issueMessage } from "../../features/page-builder/section-editors/issue-fields";
import {
  isBlogPostHero,
  isPhase3bStructuredWidgetKey
} from "../../features/page-builder/section-editors/registry-core";
import { SectionBackgroundEditor } from "./background/section-background-editor";
import { ButtonStyleEditor } from "./button-style-editor";
import { patchWindowSetting, widgetStyleOptions } from "./widget-style-options";
import { SplitStyleControls } from "./split-style-controls";

function objectValue(value: JsonValue | undefined): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
}

export function WidgetStyleEditor({ issues = [], widget, value, onChange }: WidgetEditorProps) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const widgetKey = widget.rendererKey;
  if (
    !widgetKey ||
    (!isPublicPresentationWidgetKey(widgetKey) &&
      widgetKey !== "custom_code" &&
      !isPhase3bStructuredWidgetKey(widgetKey))
  ) {
    return <p className="editor-empty-note">{t("widgets.style.noSettings")}</p>;
  }

  const presentation = objectValue(value.config.presentation);
  const preset = String(presentation.preset ?? "default");
  const sharedSettings = (
    <>
      <SplitStyleControls preset={preset} value={value} onChange={onChange} />
      <ButtonStyleEditor issues={issues} widget={widget} value={value} onChange={onChange} />
      <SectionBackgroundEditor issues={issues} widget={widget} value={value} onChange={onChange} />
    </>
  );
  if (!isPublicPresentationWidgetKey(widgetKey) || isBlogPostHero(widget)) return sharedSettings;

  const options = widgetStyleOptions(widgetKey, preset, value.config);
  const windowBehavior = objectValue(presentation.windowBehavior);
  const presentationError = issueMessage(issues, "config.presentation");
  const update = (patch: JsonObject) =>
    onChange({
      ...value,
      config: {
        ...value.config,
        presentation: {
          version: 1,
          widgetKey,
          preset: typeof presentation.preset === "string" ? presentation.preset : "default",
          ...presentation,
          ...patch
        }
      }
    });

  function updateWindow(windowClass: string, key: string, next: string) {
    update({ windowBehavior: patchWindowSetting(windowBehavior, windowClass, key, next) });
  }

  return (
    <div
      aria-describedby={presentationError ? "widget-style-panel-error" : undefined}
      aria-invalid={Boolean(presentationError) || undefined}
      className="widget-style-settings"
      id="widget-style-panel"
      tabIndex={-1}
    >
      {presentationError ? (
        <p className="field-error" id="widget-style-panel-error">
          {presentationError}
        </p>
      ) : null}
      {sharedSettings}
      <div className="widget-settings-grid">
        <Field label={t("widgets.style.headingScale")}>
          <SelectInput
            onChange={(event) => update({ headingScale: event.target.value })}
            value={String(presentation.headingScale ?? "default")}
          >
            {publicPresentationHeadingScales.map((option) => (
              <option key={option} value={option}>
                {localizedWidgetOption(option, translator)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {options.layouts.length > 0 ? (
          <Field label={t("widgets.style.layout")}>
            <SelectInput
              onChange={(event) => update({ layout: event.target.value })}
              value={String(presentation.layout ?? "default")}
            >
              {options.layouts.map((option) => (
                <option key={option} value={option}>
                  {localizedWidgetOption(option, translator)}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        <Field label={t("widgets.style.alignment")}>
          <SelectInput
            onChange={(event) => update({ alignment: event.target.value })}
            value={String(presentation.alignment ?? "start")}
          >
            {publicPresentationAlignments.map((option) => (
              <option key={option} value={option}>
                {localizedWidgetOption(option, translator)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {options.mediaPosition ? (
          <Field label={t("widgets.style.mediaPosition")}>
            <SelectInput
              onChange={(event) => update({ mediaPosition: event.target.value })}
              value={String(presentation.mediaPosition ?? "none")}
            >
              {["none", "start", "end"].map((option) => (
                <option key={option} value={option}>
                  {localizedWidgetOption(option, translator)}
                </option>
              ))}
            </SelectInput>
          </Field>
        ) : null}
        <Field label={t("widgets.style.density")}>
          <SelectInput
            onChange={(event) => update({ density: event.target.value })}
            value={String(presentation.density ?? "comfortable")}
          >
            {publicPresentationDensities.map((option) => (
              <option key={option} value={option}>
                {localizedWidgetOption(option, translator)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {options.motion ? (
          <>
            <Field label={t("widgets.style.motion")}>
              <SelectInput
                onChange={(event) =>
                  update({
                    motion: event.target.value,
                    ...(event.target.value !== "none" && !presentation.intensity
                      ? { intensity: 50 }
                      : {})
                  })
                }
                value={String(presentation.motion ?? "none")}
              >
                {publicSectionMotions.map((option) => (
                  <option key={option} value={option}>
                    {localizedWidgetOption(option, translator)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label={t("widgets.style.motionIntensity")}>
              <TextInput
                max={100}
                min={0}
                onChange={(event) => {
                  if (Number.isFinite(event.currentTarget.valueAsNumber)) {
                    update({
                      intensity: Math.min(100, Math.max(0, event.currentTarget.valueAsNumber))
                    });
                  }
                }}
                step={1}
                type="number"
                value={typeof presentation.intensity === "number" ? presentation.intensity : 0}
              />
            </Field>
          </>
        ) : null}
      </div>

      <details className="widget-responsive-settings">
        <summary>{t("widgets.style.responsive.title")}</summary>
        <p>{t("widgets.style.responsive.description")}</p>
        <div className="widget-responsive-settings__list">
          {publicWindowClasses.map((windowClass) => {
            const current = objectValue(windowBehavior[windowClass]);
            return (
              <section key={windowClass}>
                <strong>{localizedWidgetOption(windowClass, translator)}</strong>
                <div className="widget-settings-grid">
                  {options.layouts.length > 0 ? (
                    <Field label={t("widgets.style.layout")}>
                      <SelectInput
                        onChange={(event) =>
                          updateWindow(windowClass, "layout", event.target.value)
                        }
                        value={String(current.layout ?? "")}
                      >
                        <option value="">{t("widgets.style.inherit")}</option>
                        {options.layouts.map((option) => (
                          <option key={option} value={option}>
                            {localizedWidgetOption(option, translator)}
                          </option>
                        ))}
                      </SelectInput>
                    </Field>
                  ) : null}
                  <Field label={t("widgets.style.density")}>
                    <SelectInput
                      onChange={(event) => updateWindow(windowClass, "density", event.target.value)}
                      value={String(current.density ?? "")}
                    >
                      <option value="">{t("widgets.style.inherit")}</option>
                      {publicPresentationDensities.map((option) => (
                        <option key={option} value={option}>
                          {localizedWidgetOption(option, translator)}
                        </option>
                      ))}
                    </SelectInput>
                  </Field>
                </div>
              </section>
            );
          })}
        </div>
      </details>
    </div>
  );
}
