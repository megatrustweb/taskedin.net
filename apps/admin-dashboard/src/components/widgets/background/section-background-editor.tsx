import {
  blockBackgroundDefault,
  deviceHeroLayers,
  readSectionBackground
} from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { WidgetEditorProps } from "../../../features/page-builder/section-editors/types";
import { issueMessage } from "../../../features/page-builder/section-editors/issue-fields";
import { withBackground } from "./background-state";
import { FillEditor } from "./fill-editor";
import { DecorationsEditor } from "./decorations-editor";
import styles from "./background.module.css";

export function SectionBackgroundEditor({
  widget,
  value,
  issues = [],
  onChange
}: WidgetEditorProps) {
  const { t } = useOptionalAdminI18n();
  const presentation = value.config.presentation;
  const legacy =
    presentation && typeof presentation === "object" && !Array.isArray(presentation)
      ? presentation.background
      : undefined;
  const original = blockBackgroundDefault(
    widget.blockKey,
    typeof legacy === "string" ? legacy : undefined,
    value.config.featureDetailLayout
  );
  const background = readSectionBackground(value.config.sectionBackground);
  const error = issueMessage(issues, "config.sectionBackground");
  return (
    <div
      className={styles.panel}
      id="widget-background-panel"
      tabIndex={-1}
      aria-invalid={!!error || undefined}
      aria-describedby={error ? "widget-background-error" : undefined}
    >
      {error ? (
        <p id="widget-background-error" className="field-error">
          {error}
        </p>
      ) : null}
      {widget.rendererKey === "custom_code" ? <small>{t("background.frameHint")}</small> : null}
      <FillEditor
        fill={background?.fill}
        original={original.fill}
        onChange={(fill) =>
          onChange(withBackground(value, { fill, decorations: background?.decorations }))
        }
      />
      <DecorationsEditor
        layers={
          widget.blockKey === "home.hero.homeHeroV2" && background?.decorations
            ? deviceHeroLayers(background.decorations)
            : background?.decorations
        }
        original={original.decorations}
        onChange={(decorations) =>
          onChange(withBackground(value, { fill: background?.fill, decorations }))
        }
      />
    </div>
  );
}
