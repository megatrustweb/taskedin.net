import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  BookOpen,
  ChevronDown,
  Contact,
  FileText,
  Layers,
  Link2,
  PanelBottom,
  Share2,
  Smartphone,
  type LucideIcon
} from "lucide-react";
import { LocalizedField } from "../../../components/localized-field";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../../i18n/messages/catalog";
import type { FooterSection } from "../../../lib/types";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { StructureVisibility } from "../structure-shared";
import { FooterText, type FooterEditorContext } from "./footer-controls";
import {
  FooterContactsEditor,
  FooterExternalEditor,
  FooterProfileEditor
} from "./footer-details-editor";
import { FooterGroupsEditor } from "./footer-groups-editor";
import { FooterLegacyEditor } from "./footer-legacy-editor";
import { footerFormat, footerRows } from "./footer-state";
import {
  footerDocument,
  type FooterIssue,
  type FooterPanelKey,
  type FooterTarget
} from "./main-footer-state";
import styles from "./footer-panels.module.css";

const tools: Record<FooterPanelKey, { label: AdminMessageKey; Icon: LucideIcon }> = {
  overview: { label: "structure.footer.brand", Icon: PanelBottom },
  navigationGroups: { label: "structure.navigationGroups", Icon: Layers },
  contactValues: { label: "structure.contacts", Icon: Contact },
  socialLinks: { label: "structure.socials", Icon: Share2 },
  platformLinks: { label: "structure.platforms", Icon: Smartphone },
  companyProfile: { label: "structure.profile", Icon: FileText },
  policyGroups: { label: "structure.policyGroups", Icon: BookOpen },
  links: { label: "structure.links", Icon: Link2 }
};

interface FooterPanelsProps {
  section: FooterSection;
  baseline: FooterSection;
  context: FooterEditorContext;
  readOnly: boolean;
  onChange: (item: FooterSection) => void;
  active: FooterTarget | null;
  onOpen: (target: FooterTarget | null) => void;
  issue?: FooterIssue;
  hasPolicyBar: boolean;
  showName: boolean;
}

export function FooterPanels({
  context,
  baseline,
  section,
  active,
  onOpen,
  readOnly,
  onChange,
  issue,
  hasPolicyBar,
  showName
}: Readonly<FooterPanelsProps>) {
  const { t } = useAdminI18n();
  const lang = context.language;
  const doc = context.documents[lang];
  // The stored document chooses the tools. A temporarily empty URL while typing
  // must not turn a legacy document into a read-only one.
  const original = footerDocument(baseline, lang);
  const format = footerFormat(original);
  const policy = format === "legacy" && original.placement === "policy";
  const title =
    (lang === "ar" ? section.titleAr : section.titleEn) || t("structure.footer.details");
  const metadata = (
    <>
      <LocalizedField
        label={t(
          format === "structured" || policy ? "structure.footer.internalName" : "structure.name"
        )}
        language={lang}
        maxLength={500}
        onLanguageChange={context.onLanguageChange}
        value={{ ar: section.titleAr ?? "", en: section.titleEn ?? "" }}
        onChange={(selected, next) =>
          onChange({ ...section, [selected === "ar" ? "titleAr" : "titleEn"]: next })
        }
      />
      <StructureVisibility
        value={section}
        onChange={(value) => onChange({ ...section, ...value })}
      />
    </>
  );
  const panel = (key: FooterPanelKey, children: ReactNode) => {
    const current = active?.id === section.id && active.panel === key;
    const tool = tools[key];
    const name = policy
      ? t("structure.footer.policyBar")
      : key === "overview" && format !== "structured"
        ? t("structure.footer.details")
        : t(tool.label);
    const dirty = policy
      ? !sameEditorBaseline(baseline, section)
      : key === "overview"
        ? section.visibleInAr !== baseline.visibleInAr ||
          section.visibleInEn !== baseline.visibleInEn ||
          section.titleAr !== baseline.titleAr ||
          section.titleEn !== baseline.titleEn ||
          !sameEditorBaseline(original.brandDescription, doc.brandDescription)
        : key === "links"
          ? !sameEditorBaseline(doc, original)
          : !sameEditorBaseline(doc[key], original[key]);
    return (
      <ToolPanel
        name={name}
        icon={tool.Icon}
        readOnly={readOnly}
        open={current}
        dirty={dirty}
        count={Array.isArray(doc[key]) ? footerRows(doc[key]).length : undefined}
        issue={
          issue?.id === section.id && issue.panel === key && issue.language === lang
            ? issue
            : undefined
        }
        onToggle={() => onOpen(current ? null : { id: section.id, panel: key })}
      >
        {children}
      </ToolPanel>
    );
  };

  return (
    <div className={styles.section}>
      {showName && <strong dir="auto">{title}</strong>}
      {!policy &&
        panel(
          "overview",
          <>
            {metadata}
            {format === "structured" && (
              <>
                <FooterText
                  context={context}
                  label={t("structure.brandDescription")}
                  path={["brandDescription"]}
                  multiline
                />
                <small className="muted">{t("structure.footer.brandHint")}</small>
              </>
            )}
            {format === "retained" && <p className="notice">{t("structure.retained")}</p>}
          </>
        )}
      {format === "structured" && (
        <>
          {panel(
            "navigationGroups",
            <FooterGroupsEditor context={context} kind="navigationGroups" />
          )}
          {panel("socialLinks", <FooterExternalEditor context={context} kind="socialLinks" />)}
          {panel("platformLinks", <FooterExternalEditor context={context} kind="platformLinks" />)}
          {panel("contactValues", <FooterContactsEditor context={context} />)}
          {panel("companyProfile", <FooterProfileEditor context={context} />)}
          {(!hasPolicyBar || footerRows(original.policyGroups).length > 0) &&
            panel("policyGroups", <FooterGroupsEditor context={context} kind="policyGroups" />)}
        </>
      )}
      {format === "legacy" &&
        panel(
          "links",
          <>
            {policy && metadata}
            <FooterLegacyEditor context={context} fixedPlacement={policy} />
          </>
        )}
    </div>
  );
}

function ToolPanel({
  name,
  icon: Icon,
  open,
  onToggle,
  dirty,
  count,
  issue,
  readOnly,
  children
}: Readonly<{
  name: string;
  icon: LucideIcon;
  open: boolean;
  onToggle: () => void;
  dirty: boolean;
  count?: number;
  issue?: FooterIssue;
  readOnly: boolean;
  children: ReactNode;
}>) {
  const { t } = useAdminI18n();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const fields = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (!open || !issue || !fields.current) return;
    const rows = fields.current.querySelectorAll<HTMLElement>(".panel > .card");
    const row = issue.row === undefined ? null : rows.item(issue.row);
    if (row instanceof HTMLDetailsElement) row.open = true;
    const invalid = (row ?? fields.current).querySelector<HTMLElement>(
      ':invalid,[aria-invalid="true"]'
    );
    const target =
      invalid ?? row?.querySelector<HTMLElement>("input,textarea,select") ?? button.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "nearest" });
  }, [issue, open]);

  return (
    <section className={styles.panel} data-open={open} data-invalid={!!issue}>
      <h3 className={styles.heading}>
        <button
          aria-expanded={open}
          aria-controls={id}
          onClick={onToggle}
          type="button"
          ref={button}
        >
          <span className={styles.icon}>
            <Icon aria-hidden size={17} />
          </span>
          <span>{name}</span>
          {dirty && (
            <span
              className={styles.changed}
              role="img"
              aria-label={t("structure.footer.changes")}
            />
          )}
          {count !== undefined && <span className={styles.count}>{count}</span>}
          <ChevronDown className={styles.chevron} aria-hidden size={16} />
        </button>
      </h3>
      <div id={id} hidden={!open}>
        {open && (
          <fieldset className={styles.fields} ref={fields} disabled={readOnly} aria-label={name}>
            {issue && <small className="form-error">{t("structure.invalidFooter")}</small>}
            {children}
          </fieldset>
        )}
      </div>
    </section>
  );
}
