import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Plus, X } from "lucide-react";
import {
  sectionDecorationKinds,
  type SectionDecoration,
  type SectionDecorationKind
} from "@taskedin/shared-types-validation/section-background";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { AdminDialog } from "../../admin-dialog";
import { Button } from "../../ui";
import { BackgroundHeading } from "./background-clipboard";
import { ColorInput, IconAction, RangeInput } from "./background-inputs";
import { layerLimit, moveLayer, toggleDecoration } from "./background-state";
import styles from "./background.module.css";
import decor from "./decorations.module.css";

type Layers = SectionDecoration[];

export function DecorationsEditor({
  layers,
  original = [],
  onChange
}: Readonly<{
  layers?: Layers;
  original?: Layers;
  onChange: (value: Layers | undefined) => void;
}>) {
  const { t, number } = useOptionalAdminI18n();
  const [expanded, setExpanded] = useState<SectionDecorationKind | null>(null);
  const current = layers ?? original;
  const [draft, setDraft] = useState<Layers | null>(null);

  function toggle(kind: SectionDecorationKind) {
    const next = toggleDecoration(current, kind, original);
    if (next === current) return;
    if (next.length > current.length) setExpanded(kind);
    else if (expanded === kind) setExpanded(null);
    onChange(next);
  }
  return (
    <section className={styles.group} aria-label={t("background.decorations")}>
      <BackgroundHeading
        field="decorations"
        current={current}
        customized={!!layers}
        onChange={(next) => {
          setExpanded(null);
          onChange(next);
        }}
      />
      <div className={decor.info}>
        <small>
          {!layers
            ? t("background.original")
            : !layers.length
              ? t("background.empty")
              : t("background.layers")}
        </small>
        {current.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              setExpanded(null);
              onChange([]);
            }}
          >
            {t("background.clear")}
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className={decor.chooser}
        data-decoration-picker=""
        aria-haspopup="dialog"
        onClick={() => setDraft(current)}
      >
        <Plus aria-hidden size={16} />
        {t("background.choose")}
        <span dir="ltr">
          {number(current.length)} / {number(layerLimit)}
        </span>
      </button>
      <AdminDialog
        open={draft !== null}
        onClose={() => setDraft(null)}
        title={t("background.choose")}
        description={t("background.max")}
        footer={
          <>
            <span dir="ltr">
              {number(draft?.length ?? 0)} / {number(layerLimit)}
            </span>
            <Button variant="secondary" type="button" onClick={() => setDraft(null)}>
              {t("common.actions.cancel")}
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (draft && draft !== current) {
                  setExpanded(
                    draft.find((item) => !current.some((layer) => layer.kind === item.kind))
                      ?.kind ?? null
                  );
                  onChange(draft);
                }
                setDraft(null);
              }}
            >
              {t("widgets.decorations.apply")}
            </Button>
          </>
        }
      >
        {draft ? (
          <DecorationChoices
            layers={draft}
            toggle={(kind) => {
              const next = toggleDecoration(draft, kind, original);
              const previous = current.find((layer) => layer.kind === kind);
              setDraft(
                previous ? next.map((item) => (item.kind === kind ? previous : item)) : next
              );
            }}
          />
        ) : null}
      </AdminDialog>
      {current.map((layer, index) => {
        const name = t(`background.kind.${layer.kind}`);
        const active = expanded === layer.kind;
        return (
          <div key={layer.kind} data-decoration-layer={layer.kind} className={decor.layer}>
            <div className={decor.row}>
              <button
                type="button"
                aria-expanded={active}
                onClick={() => setExpanded(active ? null : layer.kind)}
              >
                <span
                  className={decor.pattern}
                  data-pattern={layer.kind}
                  style={{ color: layer.color }}
                />
                {name}
                <ChevronDown aria-hidden size={14} />
              </button>
              <IconAction
                label={t("background.earlier", { name })}
                disabled={index === 0}
                onClick={() => onChange(moveLayer(current, index, -1))}
              >
                <ArrowUp aria-hidden size={15} />
              </IconAction>
              <IconAction
                label={t("background.later", { name })}
                disabled={index === current.length - 1}
                onClick={() => onChange(moveLayer(current, index, 1))}
              >
                <ArrowDown aria-hidden size={15} />
              </IconAction>
              <IconAction
                label={t("background.remove", { name })}
                onClick={() => toggle(layer.kind)}
              >
                <X aria-hidden size={15} />
              </IconAction>
            </div>
            {active ? (
              <LayerSettings
                layer={layer}
                onChange={(next) =>
                  onChange(current.map((item) => (item.kind === next.kind ? next : item)))
                }
              />
            ) : null}
          </div>
        );
      })}
    </section>
  );
}

function LayerSettings({
  layer,
  onChange
}: Readonly<{ layer: SectionDecoration; onChange: (value: SectionDecoration) => void }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={decor.settings}>
      <ColorInput color={layer.color} onChange={(color) => onChange({ ...layer, color })} />
      <RangeInput
        label={t("background.opacity")}
        value={layer.opacity}
        onChange={(opacity) => onChange({ ...layer, opacity })}
      />
      <RangeInput
        label={t("background.scale")}
        min={25}
        max={200}
        value={layer.scale}
        onChange={(scale) => onChange({ ...layer, scale })}
      />
      <label>
        <input
          type="checkbox"
          checked={layer.animated}
          onChange={(e) => onChange({ ...layer, animated: e.currentTarget.checked })}
        />
        {t("background.animated")}
      </label>
      {layer.kind === "scrollMask" && (
        <label>
          <input
            type="checkbox"
            disabled={!layer.animated}
            checked={layer.reverse === true}
            onChange={(event) => onChange({ ...layer, reverse: event.currentTarget.checked })}
          />
          {t("background.reverseScrollMask")}
        </label>
      )}
    </div>
  );
}

export function DecorationChoices({
  layers,
  toggle
}: Readonly<{ layers: Layers; toggle: (kind: SectionDecorationKind) => void }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={decor.gallery} role="group" aria-label={t("background.layers")}>
      {sectionDecorationKinds.map((kind) => {
        const selected = layers.some((item) => item.kind === kind);
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={selected}
            disabled={!selected && layers.length >= layerLimit}
            data-decoration-kind={kind}
            onClick={() => toggle(kind)}
          >
            <span className={decor.pattern} data-pattern={kind} />
            {selected ? <Check size={14} aria-hidden /> : null}
            {t(`background.kind.${kind}`)}
          </button>
        );
      })}
    </div>
  );
}
