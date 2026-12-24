import { useEffect, useState } from "react";
import { CalendarClock, Wrench } from "lucide-react";
import {
  defaultMaintenanceBlock,
  maintenanceBlockSchema,
  type MaintenanceBlockConfig
} from "@taskedin/shared-types-validation";
import { useVisualHistory } from "../editor-safety/visual-history";
import { SitePreview } from "../site-structure/site-preview";
import visual from "../site-structure/site-visual.module.css";
import { EditorPanel } from "../../components/editor-panel";
import { LocalizedField } from "../../components/localized-field";
import { Button, Field, TextInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { localInputInstant, localScheduleInput } from "../../lib/local-date";
import type { SiteSettings } from "../../lib/types";
import layout from "./general.module.css";
import styles from "./maintenance-settings.module.css";

const fields = [
  ["eyebrow", "text", 64],
  ["title", "textarea", 160],
  ["body", "formattedText", 800],
  ["retryLabel", "text", 64]
] as const;

function MaintenanceEstimate({ returnAt }: { returnAt: string | null }) {
  const { t } = useAdminI18n();
  const target = returnAt ? Date.parse(returnAt) : null;
  const [expired, setExpired] = useState(() => target !== null && target <= Date.now());
  useEffect(() => {
    if (target === null || expired) return;
    // The browser clamps very long timers. Re-check distant estimates once a day.
    let timer: number;
    function update(instant: number) {
      const remaining = instant - Date.now();
      if (remaining <= 0) setExpired(true);
      else timer = window.setTimeout(() => update(instant), Math.min(remaining, 86_400_000));
    }
    timer = window.setTimeout(() => update(target), 0);
    return () => window.clearTimeout(timer);
  }, [expired, target]);
  return (
    <small>{t(expired ? "general.maintenance.expired" : "general.maintenance.expiration")}</small>
  );
}

export function MaintenanceSettings({
  value,
  update: commit,
  disabled = false
}: Readonly<{
  disabled?: boolean;
  value: SiteSettings;
  update: (patch: Partial<SiteSettings>) => void;
}>) {
  const { locale, t } = useAdminI18n();
  const [language, setLanguage] = useState(locale);
  const block = value.maintenanceBlock ?? defaultMaintenanceBlock;
  const location = {
    language,
    maintenanceBlock: value.maintenanceBlock,
    maintenanceMode: value.maintenanceMode
  };
  const history = useVisualHistory<typeof location>(
    "maintenance:" + value.id,
    ({ language, ...patch }) => {
      setLanguage(language);
      commit(patch);
    },
    disabled
  );
  function update(patch: Partial<SiteSettings>) {
    if (disabled) return;
    const next = { ...location, ...patch };
    history.record(location, next, { group: language });
    commit(patch);
  }
  const edit = (patch: Partial<MaintenanceBlockConfig>) =>
    update({ maintenanceBlock: { ...block, ...patch } });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  // Incomplete labels and dates are expected mid-edit. Only send validated fields to the iframe.
  const preview = { ...block };
  for (const key of [
    "titleEn",
    "titleAr",
    "descriptionEn",
    "descriptionAr",
    "retryLabelEn",
    "retryLabelAr",
    "eyebrowAr",
    "eyebrowEn"
  ] as const) {
    if (!preview[key].trim() || /[<>]/u.test(preview[key]))
      preview[key] = key.startsWith("eyebrow") ? "" : defaultMaintenanceBlock[key];
  }
  if (!preview.returnAt) preview.showCountdown = false;
  const maintenance = maintenanceBlockSchema.safeParse(preview).data ?? defaultMaintenanceBlock;

  function field([name, kind, maxLength]: (typeof fields)[number]) {
    const key = name === "body" ? "description" : name;
    const values = { ar: block[`${key}Ar`], en: block[`${key}En`] };
    const invalid = (label: string) =>
      /[<>]/u.test(label) || (key !== "eyebrow" && !label.trim())
        ? t("general.maintenance.required")
        : undefined;
    return (
      <LocalizedField
        key={name}
        id={"maintenance-" + name}
        label={t(`general.maintenance.${name}`)}
        language={language}
        onLanguageChange={setLanguage}
        value={values}
        kind={kind}
        maxLength={maxLength}
        rows={name === "body" ? 4 : 2}
        errors={{ ar: invalid(values.ar), en: invalid(values.en) }}
        onChange={(lang, text) => edit({ [`${key}${lang === "ar" ? "Ar" : "En"}`]: text })}
      />
    );
  }

  return (
    <EditorPanel
      id="maintenance-block"
      icon={Wrench}
      title={t("settings.site.maintenance")}
      description={t("general.maintenance")}
      className={styles.block}
    >
      <section
        {...history.boundaryProps}
        className={visual.workspace}
        aria-label={t("general.maintenance.editor")}
      >
        <SitePreview
          kind="maintenance"
          language={language}
          onLanguageChange={setLanguage}
          draft={{ maintenance }}
          historyControls={history.controls}
        />
        <aside className={visual.inspector}>
          <div className={visual.heading}>
            <strong>{t("settings.site.maintenance")}</strong>
            <span>{language === "ar" ? "العربية" : "English"}</span>
          </div>
          <div className={`visual-section-inspector__body ${visual.body}`}>
            <div className={styles.group}>
              <div className={styles.switches}>
                <label className={layout.check}>
                  <input
                    type="checkbox"
                    className="admin-table-checkbox"
                    checked={value.maintenanceMode}
                    onChange={(event) => update({ maintenanceMode: event.target.checked })}
                  />
                  {t("general.maintenance.enable")}
                </label>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => update({ maintenanceBlock: defaultMaintenanceBlock })}
                >
                  {t("general.reset")}
                </Button>
              </div>
              <div className={styles.columns}>
                <div className={styles.controls}>{fields.slice(0, 3).map(field)}</div>
                <div className={styles.controls}>
                  <div className={styles.option}>
                    <label className={layout.check}>
                      <input
                        type="checkbox"
                        className="admin-table-checkbox"
                        checked={block.showRetry}
                        onChange={(event) => edit({ showRetry: event.target.checked })}
                      />
                      {t("general.maintenance.retry")}
                    </label>
                    {block.showRetry && field(fields[3])}
                  </div>
                  <div className={styles.option}>
                    <label className={layout.check}>
                      <input
                        type="checkbox"
                        className="admin-table-checkbox"
                        checked={block.showCountdown}
                        onChange={(event) => edit({ showCountdown: event.target.checked })}
                      />
                      {t("general.maintenance.countdown")}
                    </label>
                    {block.showCountdown && (
                      <>
                        <Field
                          label={t("general.maintenance.return")}
                          hint={t("general.maintenance.time")}
                        >
                          <TextInput
                            id="maintenance-return"
                            type="datetime-local"
                            dir="ltr"
                            required
                            value={localScheduleInput(block.returnAt)}
                            onChange={(event) =>
                              edit({ returnAt: localInputInstant(event.target.value) })
                            }
                          />
                        </Field>
                        <div className={styles.zone}>
                          <CalendarClock size={16} aria-hidden />
                          <bdi>{zone}</bdi>
                        </div>
                        <MaintenanceEstimate key={block.returnAt} returnAt={block.returnAt} />
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </section>
    </EditorPanel>
  );
}
