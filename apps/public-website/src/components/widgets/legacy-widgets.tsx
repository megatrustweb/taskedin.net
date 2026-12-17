import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import {
  sanitizePublicCtaInternalUrl,
  sanitizePublicHttpUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";
import { defaultServiceRequestFormLabels } from "@taskedin/shared-types-validation/service-request-form-values";

import { sanitizeHtml } from "../../lib/rich-text";
import { countryOptions } from "../../lib/countries";
import { asArray, asObject, localizedString, pagePath, stringFrom } from "../../lib/i18n";
import type {
  JsonObject,
  JsonValue,
  PublicBootstrap,
  PublicCollections,
  PublicPage,
  SupportedLanguage
} from "../../lib/types";
import { pricingPlanView } from "./pricing-plan-view";
import { QuoteSummary, PlanActions, PlanModules } from "../interaction/pricing-offer";
import { TrackedLink } from "../tracked-link";
import { withButtonStyle } from "../ui/cms-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import type { WidgetBlockProps } from "./widget-types";
import { StatusMessageWidget } from "./status-message-widget";
import { ContactServiceRequestIsland } from "./contact-service-request-island.client";

function trackedNavigation(href: string): "external" | "internal" {
  return sanitizePublicCtaInternalUrl(href) ? "internal" : "external";
}

export function LegacyWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, page, widget } = props;
  const { config, content, fallbackContent, key } = widget;
  const title = stringFrom(content.title) || stringFrom(fallbackContent.title);
  const description =
    stringFrom(content.description) ||
    stringFrom(content.subtitle) ||
    stringFrom(content.summary) ||
    stringFrom(fallbackContent.description) ||
    stringFrom(fallbackContent.subtitle) ||
    stringFrom(fallbackContent.summary);

  switch (key) {
    case "hero":
    case "inner_hero":
    case "feature_detail_hero":
      return (
        <section className={`section hero ${key === "inner_hero" ? "compact-hero" : ""}`}>
          <div className="container hero-grid">
            <div>
              <h1>
                <ManagedText text={title} />
              </h1>
              {key === "inner_hero" && config.showBreadcrumbs === true ? (
                <Breadcrumbs language={language} page={page} />
              ) : null}
              {description ? <FormattedManagedText text={description} /> : null}
              <CtaRow config={config} content={content} fallbackContent={fallbackContent} />
            </div>
            <MediaPanel config={config} language={language} />
          </div>
        </section>
      );
    case "rich_text":
    case "blog_post_content":
    case "feature_guide":
    case "policy_rich_text":
      return (
        <TextSection
          html={stringFrom(content.html) || stringFrom(fallbackContent.html)}
          title={title || stringFrom(content.heading) || stringFrom(fallbackContent.heading)}
        />
      );
    case "cards_grid":
    case "benefits":
    case "how_it_works":
    case "problem_solved":
      return (
        <CardsSection
          description={description}
          items={selectItems(content, fallbackContent, key === "how_it_works" ? "steps" : key)}
          title={title}
        />
      );
    case "logo_grid":
      return <LogoGrid items={selectItems(content, fallbackContent, "logos")} title={title} />;
    case "feature_listing":
      return (
        <PageListing
          items={collections.features.map((feature) => feature.page)}
          language={language}
          title={title}
        />
      );
    case "pricing_teaser":
    case "pricing_plans":
      return (
        <PricingSection
          language={language}
          plans={collections.pricing.plans.map((plan) => pricingPlanView(plan, props))}
          title={title || (language === "ar" ? "الباقات" : "Plans")}
        />
      );
    case "comparison_table":
      return <ComparisonTable language={language} rows={collections.pricing.comparisonRows} />;
    case "faq_accordion":
      return <FaqSection faqs={collections.faqs} language={language} title={title} />;
    case "blog_listing":
      return <BlogSection posts={collections.blogPosts} language={language} title={title} />;
    case "media_gallery":
      return (
        <MediaGallery items={selectItems(content, fallbackContent, "mediaItems")} title={title} />
      );
    case "cta_banner":
      return (
        <section className="section cta-band">
          <div className="container">
            <h2>
              <ManagedText text={title} />
            </h2>
            {description ? <FormattedManagedText text={description} /> : null}
            <CtaRow config={config} content={content} fallbackContent={fallbackContent} />
          </div>
        </section>
      );
    case "contact_info":
      return <ContactInfo config={config} />;
    case "service_request_form":
      return (
        <section className="section">
          <div className="container form-layout">
            <div>
              <h2>
                <ManagedText text={title || (language === "ar" ? "طلب خدمة" : "Service request")} />
              </h2>
              {description ? <FormattedManagedText text={description} /> : null}
            </div>
            <ContactServiceRequestIsland
              buttonStyle={blockButtonStyle(config, "primary")}
              captcha={bootstrap.captcha}
              countries={countryOptions(language)}
              idPrefix={widget.id}
              labels={defaultServiceRequestFormLabels(language)}
              language={language}
              requestTypes={collections.requestTypes}
              submissionMode={props.editorPreview ? "preview" : "live"}
            />
          </div>
        </section>
      );
    case "app_store_links":
      return <ExternalLinks bootstrap={bootstrap} config={config} language={language} />;
    case "company_profile_download":
      return <DownloadBlock config={config} content={content} fallbackContent={fallbackContent} />;
    case "our_platforms":
      return <ExternalLinks bootstrap={bootstrap} language={language} />;
    case "onboarding_videos":
      return (
        <VideoSection
          content={content}
          fallbackContent={fallbackContent}
          language={language}
          title={title}
          videos={collections.onboarding.items}
        />
      );
    case "status_message":
      return <StatusMessageWidget bootstrap={bootstrap} language={language} widget={widget} />;
    default:
      return assertNeverPublicWidgetKey(key);
  }
}

function assertNeverPublicWidgetKey(key: never): never {
  throw new Error(`Unhandled registered public widget key: ${String(key)}`);
}

function selectItems(content: JsonObject, fallbackContent: JsonObject, key: string) {
  const primary = asArray(content[key]);
  return primary.length > 0 ? primary : asArray(fallbackContent[key]);
}

function itemText(item: JsonValue, key: string) {
  const object = asObject(item);
  return stringFrom(object[key]);
}

function CtaRow({
  config,
  content,
  fallbackContent
}: Readonly<{ config: JsonObject; content: JsonObject; fallbackContent: JsonObject }>) {
  const primaryLabel =
    stringFrom(content.primaryCtaLabel) ||
    stringFrom(content.buttonLabel) ||
    stringFrom(fallbackContent.primaryCtaLabel) ||
    stringFrom(fallbackContent.buttonLabel);
  const secondaryLabel =
    stringFrom(content.secondaryCtaLabel) || stringFrom(fallbackContent.secondaryCtaLabel);
  const primaryLink = stringFrom(config.primaryCtaLink) || stringFrom(config.link);
  const secondaryLink = stringFrom(config.secondaryCtaLink);

  if (!primaryLabel && !secondaryLabel) return null;
  return (
    <div className="actions">
      {primaryLabel ? (
        <TrackedLink
          className={withButtonStyle("button", blockButtonStyle(config, "primary"))}
          eventName="public_cta_click"
          eventParams={{ label: primaryLabel }}
          href={primaryLink || "#"}
          navigation={trackedNavigation(primaryLink || "#")}
        >
          {primaryLabel}
        </TrackedLink>
      ) : null}
      {secondaryLabel ? (
        <TrackedLink
          className={withButtonStyle("button secondary", blockButtonStyle(config, "secondary"))}
          eventName="public_cta_click"
          eventParams={{ label: secondaryLabel }}
          href={secondaryLink || "#"}
          navigation={trackedNavigation(secondaryLink || "#")}
        >
          {secondaryLabel}
        </TrackedLink>
      ) : null}
    </div>
  );
}

function MediaPanel({
  config,
  language
}: Readonly<{ config: JsonObject; language: SupportedLanguage }>) {
  const mediaLabel =
    stringFrom(config.mediaAlt) ||
    stringFrom(config.backgroundAlt) ||
    (language === "ar" ? "وسائط Taskedin" : "Taskedin media");
  if (!stringFrom(config.mediaId) && !stringFrom(config.backgroundMediaId)) {
    return <div className="media-fallback" aria-label={mediaLabel} />;
  }
  return <div className="media-fallback populated" aria-label={mediaLabel} />;
}

function TextSection({ html, title }: Readonly<{ html: string; title: string }>) {
  return (
    <section className="section">
      <div className="container narrow">
        {title ? (
          <h2>
            <ManagedText text={title} />
          </h2>
        ) : null}
        {html ? (
          <div className="rich-text" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
        ) : null}
      </div>
    </section>
  );
}

function CardsSection({
  description,
  items,
  title
}: Readonly<{ description: string; items: JsonValue[]; title: string }>) {
  return (
    <section className="section">
      <div className="container">
        <SectionHeading description={description} title={title} />
        <div className="card-grid">
          {items.map((item, index) => (
            <article className="item-card" key={`${itemText(item, "title")}-${index}`}>
              <h3>{itemText(item, "title") || itemText(item, "label")}</h3>
              <p>{itemText(item, "description") || itemText(item, "body")}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeading({
  description,
  title
}: Readonly<{ description?: string; title?: string }>) {
  if (!title && !description) return null;
  return (
    <div className="section-heading">
      {title ? (
        <h2>
          <ManagedText text={title} />
        </h2>
      ) : null}
      {description ? <FormattedManagedText text={description} /> : null}
    </div>
  );
}

function LogoGrid({ items, title }: Readonly<{ items: JsonValue[]; title: string }>) {
  return (
    <section className="section slim">
      <div className="container">
        <SectionHeading title={title} />
        <div className="logo-grid">
          {items.map((item, index) => (
            <span key={`${itemText(item, "label")}-${index}`}>
              {itemText(item, "label") || itemText(item, "name")}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function PageListing({
  items,
  language,
  title
}: Readonly<{ items: PublicPage[]; language: SupportedLanguage; title: string }>) {
  return (
    <section className="section">
      <div className="container">
        <SectionHeading title={title} />
        <div className="card-grid">
          {items.map((item) => (
            <a className="item-card linked" href={pagePath(item, language, "ar")} key={item.id}>
              <h3>{localizedString(language, { ar: item.titleAr, en: item.titleEn })}</h3>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function PricingSection({
  language,
  plans,
  title
}: Readonly<{
  language: SupportedLanguage;
  plans: ReturnType<typeof pricingPlanView>[];
  title: string;
}>) {
  return (
    <section className="section">
      <div className="container">
        <SectionHeading title={title} />
        <div className="pricing-grid">
          {plans.map((plan) => (
            <article className="item-card pricing-card" key={plan.key}>
              {plan.highlighted ? (
                <span className="badge">{language === "ar" ? "الأكثر طلبا" : "Popular"}</span>
              ) : null}
              <h3>{plan.name}</h3>
              <FormattedManagedText text={plan.description} />
              {plan.quote ? (
                <QuoteSummary quote={plan.quote} />
              ) : (
                <strong>
                  {plan.startingFrom} {plan.monthly.amount ?? plan.yearly.billedAmount ?? "-"}{" "}
                  {plan.currency ?? ""}
                </strong>
              )}
              <PlanModules modules={plan.modules} />
              <PlanActions
                plan={plan}
                language={language}
                period={plan.monthly.amount !== null ? "monthly" : "yearly"}
              />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ComparisonTable({
  language,
  rows
}: Readonly<{
  language: SupportedLanguage;
  rows: PublicCollections["pricing"]["comparisonRows"];
}>) {
  if (rows.length === 0) return null;
  return (
    <section className="section">
      <div className="container table-wrap">
        <table>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th>{localizedString(language, { ar: row.labelAr, en: row.labelEn })}</th>
                <td>{JSON.stringify(row.values)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FaqSection({
  faqs,
  language,
  title
}: Readonly<{ faqs: PublicCollections["faqs"]; language: SupportedLanguage; title: string }>) {
  return (
    <section className="section">
      <div className="container narrow">
        <SectionHeading title={title} />
        <div className="faq-list">
          {faqs.map((faq) => (
            <details key={faq.id}>
              <summary>
                {localizedString(language, { ar: faq.questionAr, en: faq.questionEn })}
              </summary>
              <p>{localizedString(language, { ar: faq.answerAr, en: faq.answerEn })}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function BlogSection({
  language,
  posts,
  title
}: Readonly<{
  language: SupportedLanguage;
  posts: PublicCollections["blogPosts"];
  title: string;
}>) {
  return (
    <section className="section">
      <div className="container">
        <SectionHeading title={title} />
        <div className="card-grid">
          {posts.map((post) => (
            <article className="item-card" key={post.id}>
              <h3>{localizedString(language, { ar: post.titleAr, en: post.titleEn })}</h3>
              <p>{localizedString(language, { ar: post.excerptAr, en: post.excerptEn })}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function MediaGallery({ items, title }: Readonly<{ items: JsonValue[]; title: string }>) {
  return (
    <section className="section">
      <div className="container">
        <SectionHeading title={title} />
        <div className="gallery-grid">
          {items.map((item, index) => (
            <div className="media-fallback populated" key={`${itemText(item, "caption")}-${index}`}>
              <span>{itemText(item, "caption")}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ContactInfo({ config }: Readonly<{ config: JsonObject }>) {
  const entries = ["address", "phone", "email", "whatsapp"]
    .map((key) => [key, stringFrom(config[key])] as const)
    .filter((entry) => entry[1]);
  if (entries.length === 0) return null;
  return (
    <section className="section slim">
      <div className="container contact-list">
        {entries.map(([key, value]) => (
          <a href={key === "email" ? `mailto:${value}` : undefined} key={key}>
            <strong>{key}</strong>
            <span>{value}</span>
          </a>
        ))}
      </div>
    </section>
  );
}

function ExternalLinks({
  bootstrap,
  config,
  language
}: Readonly<{ bootstrap: PublicBootstrap; config?: JsonObject; language: SupportedLanguage }>) {
  const requestedKeys = [
    stringFrom(config?.googlePlayExternalLinkKey),
    stringFrom(config?.appStoreExternalLinkKey)
  ].filter(Boolean);
  const links =
    requestedKeys.length > 0
      ? bootstrap.externalLinks.filter((link) => requestedKeys.includes(link.key))
      : bootstrap.externalLinks;
  if (links.length === 0) return null;
  return (
    <section className="section slim">
      <div className="container actions">
        {links.map((link) => (
          <TrackedLink
            className={withButtonStyle("button secondary", blockButtonStyle(config, "cards"))}
            eventName={
              link.key === "google_play"
                ? "google_play_click"
                : link.key === "app_store"
                  ? "app_store_click"
                  : "external_link_click"
            }
            eventParams={{ key: link.key }}
            href={link.url ?? "#"}
            key={link.id}
            navigation="external"
          >
            {localizedString(language, { ar: link.labelAr, en: link.labelEn }, link.key)}
          </TrackedLink>
        ))}
      </div>
    </section>
  );
}

function DownloadBlock({
  config,
  content,
  fallbackContent
}: Readonly<{ config: JsonObject; content: JsonObject; fallbackContent: JsonObject }>) {
  const label = stringFrom(content.buttonLabel) || stringFrom(fallbackContent.buttonLabel);
  const href = sanitizePublicHttpUrl(config.pdfUrl);
  if (!label || !href) return null;
  return (
    <section className="section slim">
      <div className="container">
        <TrackedLink
          className={withButtonStyle("button", blockButtonStyle(config, "primary"))}
          eventName="company_profile_download_click"
          href={href}
          navigation="external"
        >
          {label}
        </TrackedLink>
      </div>
    </section>
  );
}

function Breadcrumbs({
  language,
  page
}: Readonly<{ language: SupportedLanguage; page: PublicPage }>) {
  const parent = page.parent;
  const items = [
    ...(parent ? [{ id: parent.id, titleAr: parent.titleAr, titleEn: parent.titleEn }] : []),
    { id: page.id, titleAr: page.titleAr, titleEn: page.titleEn }
  ];
  return (
    <nav aria-label={language === "ar" ? "مسار الصفحة" : "Breadcrumb"} className="breadcrumbs">
      {items.map((item, index) => (
        <span key={item.id}>
          {index > 0 ? <span aria-hidden="true">/</span> : null}
          <span>{localizedString(language, { ar: item.titleAr, en: item.titleEn })}</span>
        </span>
      ))}
    </nav>
  );
}

function VideoSection({
  content,
  fallbackContent,
  language,
  title,
  videos
}: Readonly<{
  language: SupportedLanguage;
  title: string;
  videos: PublicCollections["onboarding"]["items"];
  content: JsonObject;
  fallbackContent: JsonObject;
}>) {
  const sharedActionLabel =
    stringFrom(content.watchLabel) || stringFrom(fallbackContent.watchLabel);
  return (
    <section className="section">
      <div className="container">
        <SectionHeading title={title} />
        <div className="card-grid">
          {videos.map((video) => {
            const actionLabel =
              localizedString(language, {
                ar: video.ctaLabelAr,
                en: video.ctaLabelEn
              }) || sharedActionLabel;
            const href = sanitizePublicHttpUrl(video.videoSourceUrl);
            return (
              <article className="item-card" key={video.id}>
                <h3>{localizedString(language, { ar: video.titleAr, en: video.titleEn })}</h3>
                <FormattedManagedText
                  text={localizedString(language, {
                    ar: video.descriptionAr,
                    en: video.descriptionEn
                  })}
                />
                {href && actionLabel ? (
                  <TrackedLink
                    eventName="onboarding_tutorial_play"
                    eventParams={{ tutorialId: video.id }}
                    href={href}
                    navigation="external"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {actionLabel}
                  </TrackedLink>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
