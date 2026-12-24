import { sliderFields } from "../slider-fields";
import type { WidgetConfig } from "../types";
import { bilingualText, media, sectionCta } from "./base-fields";
import { pricingLabelFields } from "./pricing-label-fields";

export { FaqNextStepsEditor } from "../../../../components/widgets/faq-next-steps-editor";
export { HomeBlogSelectionEditor } from "../../../../components/widgets/home-blog-selection-editor";
export { HomeFaqSelectionEditor } from "../../../../components/widgets/home-faq-selection-editor";
export { OnboardingLearningPathEditor } from "../../../../components/widgets/onboarding-learning-path-editor";

export const collectionSectionConfigs: Record<string, WidgetConfig> = {
  feature_detail_hero: {
    title: "Feature Detail Hero",
    fields: [
      bilingualText("title", "Title"),
      bilingualText("summary", "Summary", "textarea"),
      media("mediaId", "Media")
    ]
  },
  problem_solved: {
    title: "Problem Solved",
    fields: [
      bilingualText("title", "Title"),
      bilingualText("body", "Body", "textarea"),
      bilingualText("bullets", "Bullets", "textarea")
    ]
  },
  how_it_works: {
    title: "How It Works",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title"),
      bilingualText("description", "Description", "formattedText")
    ]
  },
  pricing_plans: {
    title: "Pricing Plans",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("monthlyLabel", "Monthly label"),
      bilingualText("yearlyLabel", "Yearly label"),
      bilingualText("saveLabel", "Savings label"),
      bilingualText("annualBillingLabel", "Annual billing label"),
      bilingualText("annualEquivalentLabel", "Monthly equivalent label"),
      bilingualText("popularLabel", "Most-popular label"),
      bilingualText("currentPriceLabel", "Current-price label"),
      bilingualText("beforePriceLabel", "Before-discount label"),
      bilingualText("missingPriceLabel", "Unavailable-price label"),
      bilingualText("monthlyPeriodLabel", "Monthly period label"),
      bilingualText("yearlyPeriodLabel", "Yearly period label"),
      ...pricingLabelFields("pricing"),
      {
        key: "defaultBillingPeriod",
        label: "Default billing period",
        kind: "billingPeriod",
        defaultValue: "monthly",
        target: "config"
      },
      {
        key: "showBillingToggle",
        label: "Show billing toggle",
        kind: "boolean",
        target: "config",
        defaultValue: true
      }
    ]
  },
  comparison_table: {
    title: "Comparison Table",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      bilingualText("featureColumnLabel", "Feature-column label"),
      bilingualText("actionRowLabel", "Plan action row label"),
      bilingualText("scrollInstruction", "Horizontal-scroll instruction"),
      bilingualText("missingValueLabel", "Missing-value label")
    ]
  },
  faq_accordion: {
    title: "FAQ Accordion",
    fields: [
      bilingualText("eyebrow", "Eyebrow"),
      bilingualText("title", "Title", "textarea"),
      bilingualText("description", "Description", "formattedText"),
      sectionCta("primary", "View all FAQs action", ["default"]),
      bilingualText("searchLabel", "Search label"),
      bilingualText("allLabel", "All-categories label"),
      bilingualText("clearLabel", "Clear-search label"),
      bilingualText("resultLabel", "Result-count label"),
      bilingualText("emptyTitle", "Empty-collection title"),
      bilingualText("emptyDescription", "Empty-collection description", "formattedText"),
      bilingualText("noResultsTitle", "No-results title"),
      bilingualText("noResultsDescription", "No-results description", "formattedText"),
      bilingualText("relatedLabel", "Related-action prefix"),
      {
        key: "categoryKey",
        label: "FAQ category",
        kind: "faqCategory",
        target: "config",
        defaultValue: "pricing",
        presets: ["pricingFaq"]
      },
      {
        key: "initialExpandedIndex",
        label: "Initially expanded row index",
        kind: "number",
        min: 0,
        step: 1,
        defaultValue: 0,
        presets: ["pricingFaq"],
        target: "config"
      },
      {
        key: "searchEnabled",
        label: "Search enabled",
        kind: "boolean",
        target: "config",
        defaultValue: true,
        presets: ["faqsDirectory"]
      },
      {
        key: "categoriesEnabled",
        label: "Category filters enabled",
        kind: "boolean",
        defaultValue: true,
        presets: ["faqsDirectory"],
        target: "config"
      },
      {
        key: "initialExpandedCount",
        label: "Initially expanded question count",
        kind: "number",
        defaultValue: 1,
        min: 0,
        step: 1,
        presets: ["faqsDirectory"],
        target: "config"
      }
    ]
  },
  blog_listing: {
    title: "Blog Listing",
    fields: [
      bilingualText("eyebrow", "Eyebrow", "text", ["default"]),
      bilingualText("title", "Section title", "textarea", ["default", "blogsRelated"]),
      bilingualText("description", "Description", "formattedText", ["default"]),
      bilingualText("readMoreLabel", "Fallback read-more label", "text", [
        "default",
        "blogsRelated"
      ]),
      bilingualText("readingTimeLabel", "Reading-time format (use {minutes})", "text", ["default"]),
      sectionCta("primary", "View all Blogs action", ["default"]),
      bilingualText("featuredLabel", "Featured label", "text", ["blogsFeatured"]),
      bilingualText("searchPlaceholder", "Search placeholder", "text", ["blogsIndex"]),
      bilingualText("tagFilterLabel", "Tag filter label", "text", ["blogsIndex"]),
      bilingualText("allLabel", "All label", "text", ["blogsIndex"]),
      bilingualText("readMoreLabel", "Read more label", "text", ["blogsIndex", "blogsFeatured"]),
      bilingualText("noPostsLabel", "No posts label", "text", ["blogsIndex"]),
      bilingualText("noResultsLabel", "No results label", "text", ["blogsIndex"]),
      bilingualText("previousLabel", "Previous label", "text", ["blogsIndex"]),
      bilingualText("nextLabel", "Next label", "text", ["blogsIndex"]),
      bilingualText("pageLabel", "Page label", "text", ["blogsIndex"]),
      {
        key: "searchEnabled",
        label: "Search enabled",
        kind: "boolean",
        defaultValue: true,
        presets: ["blogsIndex"],
        target: "config"
      },
      {
        key: "tagFilterEnabled",
        label: "Tag filter enabled",
        kind: "boolean",
        defaultValue: true,
        presets: ["blogsIndex"],
        target: "config"
      },
      {
        key: "categoriesEnabled",
        label: "Category filters enabled",
        kind: "boolean",
        defaultValue: true,
        presets: ["blogsIndex"],
        target: "config"
      },
      {
        key: "pageSize",
        label: "Page size (1-24)",
        kind: "number",
        min: 1,
        max: 24,
        step: 1,
        defaultValue: 6,
        presets: ["blogsIndex"],
        target: "config"
      },
      {
        key: "featuredLimit",
        label: "Featured items (0-6)",
        kind: "number",
        min: 0,
        max: 6,
        step: 1,
        defaultValue: 3,
        tab: "content",
        presets: ["blogsFeatured"],
        target: "config"
      },
      ...sliderFields("blogsFeatured")
    ]
  },
  blog_post_content: {
    title: "Blog Post Content",
    fields: [
      bilingualText("html", "Rich text content", "richText"),
      { ...bilingualText("tocLabel", "Contents heading"), max: 200 },
      { ...bilingualText("copyLabel", "Copy link label"), max: 200 },
      { ...bilingualText("copiedLabel", "Link copied message"), max: 200 },
      {
        key: "showToc",
        label: "Show table of contents",
        kind: "boolean",
        target: "config",
        defaultValue: true
      },
      {
        key: "showCopyLink",
        label: "Show copy link",
        kind: "boolean",
        target: "config",
        defaultValue: true
      },
      {
        key: "showTags",
        label: "Show tags",
        kind: "boolean",
        target: "config",
        defaultValue: true
      },
      { ...media("coverMediaId", "Cover image"), tab: "advanced" },
      { key: "author", label: "Author", kind: "text", target: "config", max: 500 },
      { key: "publishDate", label: "Publish date", kind: "text", target: "config", max: 100 }
    ]
  },
  onboarding_videos: {
    title: "Onboarding Videos",
    fields: [
      bilingualText("featuredLabel", "Featured tutorial label"),
      bilingualText("tutorialsTitle", "Tutorial library title"),
      bilingualText("allLabel", "All-categories label"),
      bilingualText("searchLabel", "Search label"),
      bilingualText("watchLabel", "Watch action label"),
      bilingualText("countLabel", "Tutorial count label"),
      bilingualText("emptyCollectionLabel", "Empty collection message", "textarea"),
      bilingualText("noResultsLabel", "No filtered results message", "textarea"),
      bilingualText("unavailableVideoLabel", "Unavailable video label"),
      {
        key: "searchEnabled",
        label: "Search enabled",
        kind: "boolean",
        target: "config",
        defaultValue: true
      }
    ]
  }
};
