"use client";

import type { PublicFeatureDetailPreset } from "@taskedin/shared-types-validation";

import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizedBlockName } from "../page-builder-localization";
import { AppDownloadRoutingPanel } from "./app-download-metrics-panel";
import { isAboutWidgetPreset, AboutWidgetEditor } from "./families/about-fields";
import { ConfiguredField, JsonArrayField } from "./families/base-fields";
import {
  FaqNextStepsEditor,
  HomeBlogSelectionEditor,
  HomeFaqSelectionEditor,
  OnboardingLearningPathEditor
} from "./families/collection-fields";
import {
  FeatureDetailWidgetEditor,
  isFeatureDetailEditorPair
} from "./families/feature-detail-fields";
import {
  BenefitItemsEditor,
  FeatureHighlightsEditor,
  IntegrationItemsEditor,
  PricingTeaserSettingsEditor,
  ShowcaseCardsEditor,
  SolutionTabsEditor
} from "./families/home-fields";
import { HomeCollectionFields } from "./families/home-collections";
import { HomeNestedText } from "./families/home-nested-text";
import { PolicyWidgetEditor, type PolicyWidgetPreset } from "./families/policy-contact-fields";
import { FeatureCategoryFilters } from "./feature-category-filters";
import { SavedTemplatePreview } from "./layout-controls";
import { getWidgetEditorFields } from "./registry-core";
import { sectionBlockCollection, SectionBlockCollections } from "./section-block-collections";
import type { WidgetConfig, WidgetEditorProps, WidgetEditorTab } from "./types";
import { localizedWidgetConfigTitle } from "./widget-localization";

export function StructuredSectionEditor({
  config,
  widget,
  value,
  onChange,
  issues = [],
  activeTab = "content"
}: WidgetEditorProps & { config: WidgetConfig; activeTab?: WidgetEditorTab }) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const presentation = value.config.presentation;
  const preset =
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    typeof presentation.preset === "string"
      ? presentation.preset
      : "default";
  const featureDetailPreset = isFeatureDetailEditorPair(widget.rendererKey ?? "", preset)
    ? (preset as PublicFeatureDetailPreset)
    : null;
  const indexPurpose =
    widget.pagePurpose === "FEATURES_INDEX" || widget.pagePurpose === "BLOG_INDEX"
      ? widget.pagePurpose
      : null;
  const featureGrid = widget.rendererKey === "feature_listing" && preset === "featuresIndexGrid";
  const showcaseCardsPreset =
    widget.rendererKey === "cards_grid" &&
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    (presentation.preset === "showcaseSlider" || presentation.preset === "featuresWheelV2");
  const solutionTabsPreset = widget.rendererKey === "cards_grid" && preset === "solutionTabs";
  const testimonialCarouselPreset =
    widget.rendererKey === "cards_grid" && preset === "testimonialCarousel";
  const homeHero = widget.rendererKey === "hero" && preset === "homeHeroV2";
  const homeCta = widget.rendererKey === "cta_banner" && preset === "default";
  const homeLogos = widget.rendererKey === "logo_grid" && preset === "default";
  const featureHighlightsPreset =
    widget.rendererKey === "feature_listing" &&
    (preset === "capabilityColumns" || preset === "useCasesSlider")
      ? preset
      : null;
  const benefitsPreset =
    widget.rendererKey === "benefits" && (preset === "mediaSplit" || preset === "editorialFeature");
  const pricingTeaser = widget.rendererKey === "pricing_teaser" && preset === "default";
  const homeBlogListing = widget.rendererKey === "blog_listing" && preset === "default";
  const integrationsOrbit = widget.rendererKey === "logo_grid" && preset === "integrationsOrbit";
  const onboardingLearningPath =
    widget.rendererKey === "cards_grid" &&
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    presentation.preset === "onboardingLearningPath";
  const faqNextSteps =
    widget.rendererKey === "cards_grid" &&
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    presentation.preset === "faqsNextSteps";
  const contactHelpPaths =
    widget.rendererKey === "cards_grid" &&
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    presentation.preset === "contactHelpPaths";
  const pricingSteps = widget.rendererKey === "how_it_works" && preset === "pricingExplainer";
  const contactServiceRequest =
    widget.rendererKey === "service_request_form" &&
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    presentation.preset === "contactServiceRequest";
  const homeFaqAccordion = widget.rendererKey === "faq_accordion" && preset === "default";
  const collection = activeTab === "content" ? sectionBlockCollection(widget, preset) : null;
  const mobileAppDownload = widget.rendererKey === "app_store_links" && preset === "mobileShowcase";
  const aboutPreset =
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    isAboutWidgetPreset(presentation.preset)
      ? presentation.preset
      : null;
  const policyPreset =
    typeof presentation === "object" &&
    presentation !== null &&
    !Array.isArray(presentation) &&
    ["policyHero", "policyDocument", "policyRelated", "policyCta"].includes(
      String(presentation.preset)
    )
      ? (presentation.preset as PolicyWidgetPreset)
      : null;
  return (
    <div className="stack structured-block-fields">
      {!aboutPreset && activeTab === "content" ? (
        <strong>
          {localizedBlockName(widget, translator.locale) ||
            localizedWidgetConfigTitle(widget.rendererKey ?? "", config.title, translator)}
        </strong>
      ) : null}
      {collection ? <SectionBlockCollections collection={collection} key={widget.id} /> : null}
      {indexPurpose && widget.ownerKind === "block" && activeTab === "content" ? (
        <SavedTemplatePreview
          purpose={indexPurpose}
          templateKey={`${indexPurpose.toLowerCase()}_template`}
        />
      ) : null}
      {featureDetailPreset && widget.ownerKind === "block" && activeTab === "content" ? (
        <SavedTemplatePreview purpose="FEATURE_DETAIL" templateKey="feature_detail_template" />
      ) : null}
      {activeTab === "content" && policyPreset ? (
        <PolicyWidgetEditor onChange={onChange} preset={policyPreset} value={value} />
      ) : activeTab === "content" && aboutPreset ? (
        <AboutWidgetEditor
          blockName={
            widget.blockKey.startsWith("about.")
              ? localizedBlockName(widget, translator.locale)
              : undefined
          }
          onChange={onChange}
          preset={aboutPreset}
          value={value}
        />
      ) : (
        <>
          <div className="grid cols-2">
            {getWidgetEditorFields(widget.rendererKey, preset)
              .filter((field) => {
                if (homeHero && ["subtitle", "supportingPoints", "mediaId"].includes(field.key))
                  return false;
                if (homeCta && field.key === "backgroundMediaId") return false;
                if (field.tab === "advanced") return activeTab === "advanced";
                if (activeTab === "content" && field.target === "config" && field.tab !== "content")
                  return false;
                if (
                  activeTab === "advanced" &&
                  (field.target !== "config" || field.tab === "content")
                )
                  return false;
                if (widget.rendererKey === "inner_hero" && preset !== "faqsHero")
                  return !field.key.startsWith("visual");
                return true;
              })
              .map((field) =>
                pricingTeaser && (field.key === "monthlyLabel" || field.key === "yearlyLabel") ? (
                  <HomeNestedText
                    key={field.key}
                    field={field.key}
                    value={value}
                    onChange={onChange}
                  />
                ) : (
                  <ConfiguredField
                    field={field}
                    initialLanguage={translator.locale}
                    issues={issues}
                    key={field.key}
                    onChange={onChange}
                    value={value}
                  />
                )
              )}
            {homeHero && activeTab === "content" ? (
              <HomeNestedText field="mediaAlt" value={value} onChange={onChange} />
            ) : null}
          </div>
          {activeTab === "advanced" && mobileAppDownload ? (
            <AppDownloadRoutingPanel subjectId={widget.id} />
          ) : null}
          {activeTab === "content" && pricingSteps ? (
            <OnboardingLearningPathEditor
              collection="steps"
              description={t("widgets.pricing.stepsHint")}
              emptyLabel={t("widgets.pricing.emptySteps")}
              idPrefix="pricing-step"
              itemLabel={t("widgets.collection.steps.item")}
              onChange={onChange}
              title={t("widgets.collection.steps.title")}
              value={value}
            />
          ) : null}
          {activeTab === "content" && onboardingLearningPath ? (
            <OnboardingLearningPathEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && contactServiceRequest ? (
            <OnboardingLearningPathEditor
              ariaLabel={t("widgets.contact.trust.title")}
              description={t("widgets.contact.trust.description")}
              emptyLabel={t("widgets.contact.trust.empty")}
              idPrefix="contact-trust"
              itemLabel={t("widgets.contact.trust.item")}
              maxItems={6}
              onChange={onChange}
              title={t("widgets.contact.trust.title")}
              value={value}
            />
          ) : null}
          {activeTab === "content" && faqNextSteps ? (
            <FaqNextStepsEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && contactHelpPaths ? (
            <FaqNextStepsEditor
              ariaLabel={t("widgets.contact.helpPaths.title")}
              description={t("widgets.contact.helpPaths.description")}
              emptyLabel={t("widgets.contact.helpPaths.empty")}
              idPrefix="contact-help"
              onChange={onChange}
              title={t("widgets.contact.helpPaths.title")}
              value={value}
            />
          ) : null}
          {activeTab === "content" && showcaseCardsPreset ? (
            <ShowcaseCardsEditor
              onChange={onChange}
              presentation={preset === "featuresWheelV2" ? preset : "showcaseSlider"}
              value={value}
            />
          ) : null}
          {activeTab === "content" && solutionTabsPreset ? (
            <SolutionTabsEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && (testimonialCarouselPreset || homeCta || homeLogos) ? (
            <HomeCollectionFields
              group={homeCta ? "cta_banner" : homeLogos ? "logo_grid" : "testimonialCarousel"}
              onChange={onChange}
              value={value}
            />
          ) : null}
          {activeTab === "content" && featureHighlightsPreset ? (
            <FeatureHighlightsEditor
              onChange={onChange}
              preset={featureHighlightsPreset}
              value={value}
            />
          ) : null}
          {activeTab === "content" && benefitsPreset && preset === "mediaSplit" ? (
            <BenefitItemsEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && pricingTeaser ? (
            <PricingTeaserSettingsEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && homeBlogListing ? (
            <HomeBlogSelectionEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && homeFaqAccordion ? (
            <HomeFaqSelectionEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && integrationsOrbit ? (
            <IntegrationItemsEditor onChange={onChange} value={value} />
          ) : null}
          {activeTab === "content" && featureDetailPreset ? (
            <FeatureDetailWidgetEditor
              onChange={onChange}
              preset={featureDetailPreset}
              value={value}
            />
          ) : null}
          {activeTab === "content" && featureGrid ? (
            <FeatureCategoryFilters value={value} onChange={onChange} />
          ) : null}
          {activeTab !== "content" ||
          featureGrid ||
          showcaseCardsPreset ||
          solutionTabsPreset ||
          testimonialCarouselPreset ||
          featureHighlightsPreset ||
          benefitsPreset ||
          onboardingLearningPath ||
          faqNextSteps ||
          contactHelpPaths ||
          contactServiceRequest ||
          homeBlogListing ||
          homeFaqAccordion ||
          integrationsOrbit ||
          featureDetailPreset
            ? null
            : config.repeatedJson?.map((fieldKey) => (
                <JsonArrayField
                  fieldKey={fieldKey}
                  issues={issues}
                  key={fieldKey}
                  onChange={onChange}
                  value={value}
                />
              ))}
        </>
      )}
    </div>
  );
}
