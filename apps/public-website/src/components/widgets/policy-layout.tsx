import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import {
  publicPolicyDateSchema,
  publicPolicyHeroSettingsSchema
} from "@taskedin/shared-types-validation";
import { CalendarDays, ChevronRight, History, Languages, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { asObject, localizedInternalPath, stringFrom } from "../../lib/i18n";
import { CmsLink } from "../ui/cms-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import { SectionShell } from "../ui/section-shell";
import type { PublicWidgetViewModel, WidgetBlockProps } from "./widget-types";

function policyPresentation(widget: PublicWidgetViewModel) {
  if (widget.presentation.dispatch !== "policy") {
    throw new Error(`Policy renderer received non-policy widget ${widget.key}`);
  }
  return widget.presentation.value;
}

export function policyContentText(widget: PublicWidgetViewModel, key: string) {
  return stringFrom(widget.content[key]).trim();
}

export function PolicyWidgetFrame({
  children,
  className,
  headingId,
  widget
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  widget: PublicWidgetViewModel;
}>) {
  const presentation = policyPresentation(widget);
  return (
    <SectionShell
      surface={{
        decorations: blockBackgroundDefault(
          `policy.${presentation.widgetKey}.${presentation.preset}`,
          presentation.background
        ).decorations,
        ...widget.sectionBackground
      }}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`policy-section policy-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={headingId}
      mediaPosition={presentation.mediaPosition}
      presentation={presentation.layout}
      windowBehavior={presentation.windowBehavior}
      width="content"
    >
      <div
        className={`section-shell__container policy-widget ${className}`}
        data-widget-key={presentation.widgetKey}
        data-widget-preset={presentation.preset}
      >
        {children}
      </div>
    </SectionShell>
  );
}

function requestedPageTitle(props: Pick<WidgetBlockProps, "language" | "page">) {
  return props.language === "ar" ? props.page.titleAr.trim() : props.page.titleEn.trim();
}

function formatPolicyDate(value: unknown, language: WidgetBlockProps["language"]) {
  const parsed = publicPolicyDateSchema.safeParse(value);
  if (!parsed.success) return null;
  const [year, month, day] = parsed.data.split("-").map(Number);
  return new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function MetadataItem({
  icon: Icon,
  label,
  value
}: Readonly<{
  icon: LucideIcon;
  label: string;
  value: string;
}>) {
  if (!label || !value) return null;
  return (
    <div>
      <dt>
        <Icon aria-hidden size={18} strokeWidth={1.8} />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

export function PolicyHero(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const settingsResult = publicPolicyHeroSettingsSchema.safeParse(asObject(widget.config.policy));
  const settings = settingsResult.success
    ? settingsResult.data
    : publicPolicyHeroSettingsSchema.parse({});
  const title = policyContentText(widget, "title") || requestedPageTitle(props);
  if (!title) return null;
  const headingId = `${widget.id}-heading`;
  const missingDateLabel =
    policyContentText(widget, "missingDateLabel") ||
    (language === "ar" ? "غير محدد" : "Not specified");
  const effectiveDate = formatPolicyDate(settings.effectiveDate, language) || missingDateLabel;
  const lastUpdatedDate = formatPolicyDate(settings.lastUpdatedDate, language) || missingDateLabel;
  const homePath = localizedInternalPath("/", language, bootstrap.defaultLanguage);

  return (
    <PolicyWidgetFrame className="policy-hero" headingId={headingId} widget={widget}>
      {settings.showBreadcrumb ? (
        <nav
          aria-label={language === "ar" ? "مسار الصفحة" : "Breadcrumb"}
          className="policy-breadcrumb"
        >
          <CmsLink href={homePath} kind="internal" prefetch={false} state="enabled" variant="text">
            {policyContentText(widget, "homeLabel") || (language === "ar" ? "الرئيسية" : "Home")}
          </CmsLink>
          <ChevronRight aria-hidden className="policy-directional-icon" size={16} />
          <span aria-current="page">
            <ManagedText sectionMotion="none" text={title} />
          </span>
        </nav>
      ) : null}
      {policyContentText(widget, "eyebrow") ? (
        <p className="policy-eyebrow">{policyContentText(widget, "eyebrow")}</p>
      ) : null}
      <h1 id={headingId}>
        <ManagedText sectionMotion="none" text={title} />
      </h1>
      <FormattedManagedText
        className="policy-hero__description"
        sectionMotion="none"
        text={policyContentText(widget, "description")}
      />
      <dl className="policy-metadata">
        <MetadataItem
          icon={CalendarDays}
          label={policyContentText(widget, "effectiveDateLabel")}
          value={effectiveDate}
        />
        <MetadataItem
          icon={History}
          label={policyContentText(widget, "lastUpdatedLabel")}
          value={lastUpdatedDate}
        />
        <MetadataItem
          icon={Languages}
          label={policyContentText(widget, "languageLabel")}
          value={policyContentText(widget, "languageValue")}
        />
      </dl>
    </PolicyWidgetFrame>
  );
}
