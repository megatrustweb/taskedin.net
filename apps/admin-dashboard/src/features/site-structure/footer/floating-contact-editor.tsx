"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { Button, Field, TextInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../../lib/types";
import {
  FooterRowActions,
  footerRowName,
  footerUpdate,
  type FooterEditorContext
} from "./footer-controls";
import { footerRows, moveFooterRow, newFooterId } from "./footer-state";
import { ContactItemFields } from "./contact-item-fields";
import styles from "./floating-contact-editor.module.css";

function ids(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];
}

export function FloatingContactEditor({ context }: Readonly<{ context: FooterEditorContext }>) {
  const { t } = useAdminI18n();
  const { language } = context;
  const [expanded, setExpanded] = useState("");
  const doc = context.documents[language];
  const raw = doc.floatingContact;
  const settings: JsonObject = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const defaults = new Map<string, { name: string; key?: string }>([
    ["@contact", { name: t("structure.dock.contact") }]
  ]);
  for (const row of footerRows(doc.socialLinks)) {
    if (typeof row.id !== "string") continue;
    const source = context.links.find((link) => link.key === row.externalLinkKey);
    const name = language === "ar" ? source?.labelAr : source?.labelEn;
    defaults.set(row.id, {
      name: footerRowName(row, language, name || String(row.externalLinkKey ?? "")),
      key: source?.key
    });
  }
  // Only a channel edit detaches the list. Visibility and ordering continue to
  // follow the original Social links until the editor customizes individual rows.
  const items: JsonObject[] = Array.isArray(settings.items)
    ? footerRows(settings.items)
    : [...defaults.keys()].map((id) => ({ id, useDefault: true }));
  const keys = items.map((item) => String(item.id));
  const order = [...new Set([...ids(settings.order), ...keys])].filter((id) => keys.includes(id));
  const hidden = new Set(ids(settings.hidden).filter((id) => keys.includes(id)));
  const enabled = settings.enabled !== false;
  function patch(changes: JsonObject) {
    footerUpdate(context, ["floatingContact"], { ...settings, ...changes });
  }
  function add() {
    const id = newFooterId();
    patch({ items: [...items, { id, url: "", label: "" }], order: [...order, id] });
    setExpanded(id);
  }
  return (
    <div className={styles.settings}>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => patch({ enabled: e.target.checked })}
        />
        <strong>{t("structure.dock.enabled")}</strong>
      </label>
      {enabled && (
        <>
          <Field label={t("structure.dock.label")}>
            <TextInput
              value={String(settings.label ?? "")}
              maxLength={72}
              placeholder={t("structure.dock.default")}
              onChange={(e) => patch({ label: e.target.value })}
            />
          </Field>
          <small className="muted">{t("structure.dock.hint")}</small>
          <div className={styles.list}>
            {order.map((id, index) => {
              const position = keys.indexOf(id);
              const item = items[position]!;
              const original = defaults.get(id);
              const source =
                context.links.find((l) => l.key === item.externalLinkKey) ??
                context.navigation.find((n) => n.id === item.navigationItemId);
              const name =
                String(item.label || "").trim() ||
                (item.useDefault
                  ? original?.name
                  : language === "ar"
                    ? source?.labelAr
                    : source?.labelEn) ||
                t("structure.dock.new");
              const open = expanded === id;
              return (
                <div className={styles.item} key={id}>
                  <div className={styles.row}>
                    <input
                      className="admin-table-checkbox"
                      type="checkbox"
                      aria-label={t("structure.dock.visible", { name })}
                      checked={!hidden.has(id)}
                      onChange={(event) => {
                        if (event.target.checked) hidden.delete(id);
                        else hidden.add(id);
                        patch({ hidden: [...hidden] });
                      }}
                    />
                    <button
                      type="button"
                      className={styles.expand}
                      aria-expanded={open}
                      onClick={() => setExpanded(open ? "" : id)}
                    >
                      <bdi>{name}</bdi>
                      <ChevronDown aria-hidden size={15} />
                    </button>
                    <FooterRowActions
                      name={name}
                      count={order.length}
                      index={index}
                      onMove={(direction) =>
                        patch({ order: moveFooterRow(order, index, direction) })
                      }
                      onRemove={() => {
                        hidden.delete(id);
                        patch({
                          items: items.filter((row) => row.id !== id),
                          order: order.filter((key) => key !== id),
                          hidden: [...hidden]
                        });
                        if (open) setExpanded("");
                      }}
                    />
                  </div>
                  {open && (
                    <ContactItemFields
                      key={language}
                      context={context}
                      row={item}
                      position={position}
                      original={original}
                      onChange={(next) =>
                        patch({ items: items.map((row) => (row.id === id ? next : row)) })
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>
          <Button type="button" variant="secondary" disabled={order.length >= 13} onClick={add}>
            <Plus aria-hidden size={16} />
            {t("structure.dock.add")} · {order.length}/13
          </Button>
        </>
      )}
      {raw && (
        <button
          type="button"
          className={styles.reset}
          onClick={() => {
            setExpanded("");
            footerUpdate(
              context,
              ["floatingContact"],
              settings.label ? { label: settings.label } : undefined
            );
          }}
        >
          {t("structure.dock.reset")}
        </button>
      )}
    </div>
  );
}
