"use client";

import { Layers3, X } from "lucide-react";
import type { FeatureDetailLayout } from "@taskedin/shared-types-validation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { AdminFilterBar, AdminFilterSearch } from "../../../components/admin-filter-bar";
import { useFocusTrap } from "../../../components/shell/use-focus-trap";
import { LocalizedAdminMessage } from "../../../components/ui";
import { BlockFilters } from "../blocks/block-metadata";
import { filterBlockOptions } from "../blocks/block-options";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { BlockDefinition } from "../types";
import { BlockPickerActions } from "./block-picker-actions";
import { BlockPickerCard } from "./block-picker-card";
import { createPickerPreviewLoader } from "./block-picker-previews";
import styles from "./block-picker.module.css";
import { getCachedBlockDefinition } from "./block-preview-thumbnail";
import type { BlockOption, PickerBlockSource } from "./types";
import { selectedFeatureLayouts } from "./section-addition";

export type BlockPickerTarget = { mode: "single" | "multiple"; beforeId?: string };

export interface BlockPickerDialogProps {
  blocks: BlockOption[];
  blockSource: PickerBlockSource;
  mutationError?: string | null;
  mode: BlockPickerTarget["mode"];
  mixedFeatureLayouts?: boolean;
  onAdd: (ids: string[], layouts?: ReadonlyMap<string, FeatureDetailLayout>) => Promise<boolean>;
  onClose: () => void;
  previewBaseUrl: string;
}

export function toggleBlockSelection(
  current: ReadonlySet<string>,
  id: string,
  mode: "single" | "multiple"
): Set<string> {
  if (mode === "single") return new Set(current.has(id) ? [] : [id]);
  const next = new Set(current);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function orderedSelectedBlockIds(
  blocks: readonly BlockOption[],
  selected: ReadonlySet<string>
): string[] {
  return blocks.filter((block) => selected.has(block.id)).map((block) => block.id);
}

export function BlockPickerDialog({
  blocks,
  blockSource,
  mutationError,
  mixedFeatureLayouts = false,
  mode,
  onAdd,
  onClose,
  previewBaseUrl
}: Readonly<BlockPickerDialogProps>) {
  const { number, t } = useOptionalAdminI18n();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [family, setFamily] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [layout, setLayout] = useState("");
  const layouts = selectedFeatureLayouts(mixedFeatureLayouts, blocks, selected, layout);
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLElement>(null);
  const detailCache = useRef(new Map<string, Promise<BlockDefinition>>());
  const [addFailed, setAddFailed] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  const dismiss = useCallback(() => {
    if (!submitting) close.current();
  }, [submitting]);
  useFocusTrap({
    active: true,
    containerRef: dialogRef,
    lockBodyScroll: true,
    onEscape: dismiss
  });
  const categories = useMemo(
    () => [...new Set(blocks.map((block) => block.category))].sort(),
    [blocks]
  );
  const matches = useMemo(
    () => filterBlockOptions(blocks, category, family, search),
    [blocks, category, family, search]
  );

  const loadPreview = useMemo(() => {
    const load = createPickerPreviewLoader(blockSource, matches, { category, family, search });
    return (id: string) => getCachedBlockDefinition(detailCache.current, load, id);
  }, [blockSource, matches, category, family, search]);
  const ordered = orderedSelectedBlockIds(blocks, selected);
  const positions = new Map(ordered.map((id, index) => [id, index + 1]));
  const visible = selectedOnly ? matches.filter(({ id }) => selected.has(id)) : matches;
  const toggle = useCallback(
    (id: string) => {
      if (selectedOnly && selected.size === 1) setSelectedOnly(false);
      setSelected((current) => toggleBlockSelection(current, id, mode));
    },
    [mode, selectedOnly, selected.size]
  );

  async function submitSelection() {
    if (!selected.size || submitting || layouts === "required") return;
    setAddFailed(false);
    setSubmitting(true);
    try {
      if (await onAdd(ordered, layouts)) onClose();
      else setAddFailed(true);
    } catch {
      setAddFailed(true);
    } finally {
      setSubmitting(false);
    }
  }

  const dialog = (
    <div className="admin-dialog-backdrop block-picker-backdrop">
      <section
        aria-labelledby="block-picker-title"
        aria-modal="true"
        className={`admin-dialog block-picker-dialog ${styles.dialog}`}
        data-has-selection={selected.size ? "true" : undefined}
        ref={dialogRef}
        role="dialog"
      >
        <header>
          <div>
            <Layers3 aria-hidden size={22} />
            <div>
              <h2 id="block-picker-title">{t("pageBuilder.blocks.list.title")}</h2>
              <p>
                {mode === "multiple"
                  ? t("pageBuilder.picker.description.multiple")
                  : t("pageBuilder.picker.description.single")}
              </p>
            </div>
          </div>
          <button
            aria-label={t("pageBuilder.actions.closeBlocksLibrary")}
            disabled={submitting}
            onClick={dismiss}
            type="button"
          >
            <X aria-hidden size={18} />
          </button>
        </header>
        <div
          aria-label={t("pageBuilder.picker.filters")}
          className="block-picker-filters"
          role="region"
        >
          <AdminFilterBar
            hasActiveFilters={Boolean(search || category || family || selectedOnly)}
            onSubmit={(event) => event.preventDefault()}
            onClear={() => {
              setSearch("");
              setCategory("");
              setFamily("");
              setSelectedOnly(false);
            }}
          >
            <AdminFilterSearch
              onChange={setSearch}
              onClear={() => setSearch("")}
              placeholder={t("pageBuilder.picker.search")}
              value={search}
            />
            <BlockFilters
              categories={categories}
              category={category}
              family={family}
              onCategory={setCategory}
              onFamily={setFamily}
            />
          </AdminFilterBar>
          <div className={styles.summary}>
            <span role="status">
              {t("pageBuilder.picker.resultCount", {
                shown: number(visible.length),
                total: number(blocks.length)
              })}
            </span>
            {mode === "multiple" && (
              <label>
                <input
                  checked={selectedOnly}
                  className="admin-table-checkbox"
                  disabled={!selected.size}
                  onChange={(event) => setSelectedOnly(event.target.checked)}
                  type="checkbox"
                />
                {t("pageBuilder.picker.selectedOnly")}
              </label>
            )}
          </div>
        </div>
        <div
          aria-label={t("pageBuilder.picker.results")}
          className={`block-picker-grid ${styles.grid}`}
          role="region"
        >
          {visible.map((block) => (
            <BlockPickerCard
              block={block}
              disabled={submitting}
              key={block.id}
              loadPreview={loadPreview}
              onToggle={toggle}
              order={positions.get(block.id)}
              previewBaseUrl={previewBaseUrl}
            />
          ))}
          {!visible.length ? (
            <p className="block-picker-empty">{t("pageBuilder.picker.empty")}</p>
          ) : null}
        </div>
        {selected.size ? (
          <footer>
            {addFailed && (
              <p className={styles.error} role="alert">
                <LocalizedAdminMessage
                  message={mutationError || t("pageBuilder.composition.error")}
                />
              </p>
            )}
            <button
              className={styles.clear}
              disabled={submitting}
              onClick={() => {
                setSelected(new Set());
                setSelectedOnly(false);
                setAddFailed(false);
              }}
              type="button"
            >
              {t("common.actions.clearSelection")}
            </button>
            <BlockPickerActions
              count={selected.size}
              submitting={submitting}
              layout={layouts === "required" ? "" : layouts ? layout : undefined}
              onLayoutChange={setLayout}
              onSubmit={() => void submitSelection()}
            />
          </footer>
        ) : null}
      </section>
    </div>
  );
  return typeof document === "undefined" ? dialog : createPortal(dialog, document.body);
}
