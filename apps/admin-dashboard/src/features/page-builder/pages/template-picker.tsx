import { Check, ListPlus, Replace, Search } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";

import { GlobalTooltip } from "../../../components/global-tooltip";
import { useFocusTrap } from "../../../components/shell/use-focus-trap";
import { TextInput } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { PagePurpose, TemplateSummary } from "../types";
import { localizedTemplateName } from "../page-builder-localization";
import { compatibleTemplateOptions, templateApplicationCopy } from "./page-state";
import styles from "./template-picker.module.css";

export interface TemplateDecision {
  template: TemplateSummary;
  mode: "APPEND" | "REPLACE";
}

export function TemplatePicker({
  id,
  trigger,
  busy,
  canApply = true,
  currentId,
  purpose,
  hasDrafts,
  templates,
  onClose,
  onChoose
}: Readonly<{
  id: string;
  trigger: RefObject<HTMLButtonElement | null>;
  busy: boolean;
  canApply?: boolean;
  hasDrafts: boolean;
  currentId: string;
  purpose: PagePurpose;
  templates: TemplateSummary[];
  onClose: () => void;
  onChoose: (decision: TemplateDecision) => void;
}>) {
  const translator = useOptionalAdminI18n();
  const { direction, locale, plural, t } = translator;
  const box = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const active = compatibleTemplateOptions(templates, purpose);
  const matches = active.filter((template) =>
    [template.nameEn, template.nameAr, template.key].some((value) =>
      value.toLowerCase().includes(query)
    )
  );
  const rank = (template: TemplateSummary) =>
    template.id === currentId ? 0 : template.purpose === purpose ? 1 : 2;
  matches.sort((a, b) => rank(a) - rank(b));

  useLayoutEffect(() => {
    function position() {
      if (!trigger.current || !box.current) return;
      const rect = trigger.current.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, 420), window.innerWidth - 24);
      const edge = direction === "rtl" ? rect.right - width : rect.left;
      const below = window.innerHeight - rect.bottom - 18;
      const above = rect.top - 18;
      const down = below >= 320 || below >= above;
      const height = Math.min(428, Math.max(192, down ? below : above), window.innerHeight - 24);
      Object.assign(box.current.style, {
        width: width + "px",
        left: Math.min(window.innerWidth - width - 12, Math.max(12, edge)) + "px",
        maxHeight: height + "px",
        top: down ? Math.min(rect.bottom + 6, window.innerHeight - height - 12) + "px" : "auto",
        bottom: down
          ? "auto"
          : Math.min(window.innerHeight - rect.top + 6, window.innerHeight - height - 12) + "px"
      });
    }
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [direction, trigger]);

  useEffect(() => {
    function outside(event: PointerEvent) {
      const node = event.target;
      if (node instanceof Node && !box.current?.contains(node) && !trigger.current?.contains(node))
        onClose();
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [onClose, trigger]);

  useFocusTrap({
    active: true,
    containerRef: box,
    restoreFocusRef: trigger,
    onEscape: onClose,
    lockBodyScroll: true
  });

  return (
    <div
      ref={box}
      id={id}
      className={styles.picker}
      role="dialog"
      aria-label={t("pages.form.template.source")}
    >
      <div className={`field ${styles.search}`}>
        <Search aria-hidden size={17} />
        <TextInput
          id={id + "-search"}
          type="search"
          value={search}
          aria-label={t("pages.source.search")}
          placeholder={t("pages.source.search")}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>
      {hasDrafts ? (
        <p className={styles.message} role="status">
          {t("pages.source.unsaved")}
        </p>
      ) : null}
      <ul>
        {matches.map((template) => {
          const name = localizedTemplateName(template, locale);
          const current = template.id === currentId;
          return (
            <li key={template.id} aria-current={current || undefined}>
              <div>
                <span>
                  {name}
                  {current ? <Check aria-hidden size={16} /> : null}
                </span>
                <small>{plural("pageBuilder.templates.sectionCount", template.sectionCount)}</small>
              </div>
              {(["APPEND", "REPLACE"] as const).map((mode) => {
                const append = mode === "APPEND";
                const Icon = append ? ListPlus : Replace;
                const copy = templateApplicationCopy(mode, translator);
                const empty = append && template.sectionCount === 0;
                const reason = !canApply
                  ? t("pages.source.unavailable")
                  : hasDrafts
                    ? t("pages.source.unsaved")
                    : busy
                      ? t("pages.source.busy")
                      : empty
                        ? t("pages.source.emptyAppend")
                        : undefined;
                const actionLabel = t(append ? "pages.source.append" : "pages.source.replace", {
                  name
                });
                return (
                  <GlobalTooltip key={mode} content={reason ?? copy.description}>
                    <span
                      className={styles.action}
                      tabIndex={reason ? 0 : undefined}
                      role={reason ? "group" : undefined}
                      aria-label={reason ? [actionLabel, reason].join(". ") : undefined}
                    >
                      <button
                        className={`table-icon-action${append ? "" : " danger"}`}
                        aria-label={actionLabel}
                        disabled={!!reason}
                        type="button"
                        onClick={() => onChoose({ template, mode })}
                      >
                        <Icon aria-hidden size={17} />
                      </button>
                    </span>
                  </GlobalTooltip>
                );
              })}
            </li>
          );
        })}
      </ul>
      {!matches.length ? (
        <p className={styles.message} role="status">
          {t(active.length ? "pages.source.noMatches" : "pageBuilder.page.template.empty")}
        </p>
      ) : null}
    </div>
  );
}
