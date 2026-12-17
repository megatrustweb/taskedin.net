import type { CollectionConfig } from "../components/admin/collection-manager-config";
import type { AdminMessageKey } from "../i18n/messages/catalog";

const contentFieldMessageKeys = {
  "_count.items": "content.fields.faqCount",
  "_count.videos": "content.fields.videoCount",
  "category.nameEn": "content.fields.category",
  answerAr: "content.fields.answerAr",
  answerEn: "content.fields.answerEn",
  canonicalUrlAr: "content.fields.canonicalUrlAr",
  canonicalUrlEn: "content.fields.canonicalUrlEn",
  categoryId: "content.fields.categoryId",
  contentAr: "content.fields.contentAr",
  contentEn: "content.fields.contentEn",
  coverMediaId: "content.fields.coverMediaId",
  ctaLabelAr: "content.fields.ctaLabelAr",
  ctaLabelEn: "content.fields.ctaLabelEn",
  descriptionAr: "content.fields.descriptionAr",
  descriptionEn: "content.fields.descriptionEn",
  durationSeconds: "content.fields.durationSeconds",
  excerptAr: "content.fields.excerptAr",
  excerptEn: "content.fields.excerptEn",
  indexable: "content.fields.indexable",
  isActive: "content.fields.isActive",
  isFeatured: "content.fields.isFeatured",
  key: "content.fields.key",
  nameAr: "content.fields.nameAr",
  nameEn: "content.fields.nameEn",
  ordering: "content.fields.ordering",
  pageId: "content.fields.pageId",
  publishedAt: "content.fields.publishedAt",
  questionAr: "content.fields.questionAr",
  questionEn: "content.fields.questionEn",
  relatedExternalLinkKey: "content.fields.relatedExternalLinkKey",
  relatedLabelAr: "content.fields.relatedLabelAr",
  relatedLabelEn: "content.fields.relatedLabelEn",
  relatedPageId: "content.fields.relatedPageId",
  scheduledAt: "content.fields.scheduledAt",
  showOnHome: "content.fields.showOnHome",
  slugAr: "content.fields.slugAr",
  slugEn: "content.fields.slugEn",
  status: "content.fields.status",
  thumbnailMediaId: "content.fields.thumbnailMediaId",
  titleAr: "content.fields.titleAr",
  titleEn: "content.fields.titleEn",
  uploadedMediaId: "content.fields.uploadedMediaId",
  updatedAt: "content.blog.table.updated",
  videoSourceUrl: "content.fields.videoSourceUrl"
} as const satisfies Record<string, AdminMessageKey>;

const contentGroupMessageKeys = {
  answer: "content.fieldGroups.answer",
  canonicalUrl: "content.fieldGroups.canonicalUrl",
  content: "content.fieldGroups.content",
  ctaLabel: "content.fieldGroups.ctaLabel",
  description: "content.fieldGroups.description",
  excerpt: "content.fieldGroups.excerpt",
  name: "content.fieldGroups.name",
  question: "content.fieldGroups.question",
  relatedLabel: "content.fieldGroups.relatedLabel",
  slug: "content.fieldGroups.slug",
  title: "content.fieldGroups.title"
} as const satisfies Record<string, AdminMessageKey>;

function contentFieldMessages(field: CollectionConfig["formFields"][number]) {
  const group = field.key.match(/^(.*)(Ar|En)$/)?.[1];
  return {
    ...field,
    labelKey: contentFieldMessageKeys[field.key as keyof typeof contentFieldMessageKeys],
    groupLabelKey: group
      ? contentGroupMessageKeys[group as keyof typeof contentGroupMessageKeys]
      : undefined
  };
}

function contentConfig(
  config: CollectionConfig,
  keys: Readonly<{
    title: AdminMessageKey;
    description: AdminMessageKey;
    empty: AdminMessageKey;
  }>
): CollectionConfig {
  return {
    ...config,
    titleKey: keys.title,
    descriptionKey: keys.description,
    emptyTitleKey: keys.empty,
    listFields: config.listFields.map(contentFieldMessages),
    formFields: config.formFields.map(contentFieldMessages)
  };
}

const slugFields = [
  { key: "slugAr", label: "Slug AR" },
  { key: "slugEn", label: "Slug EN" }
] satisfies CollectionConfig["formFields"];

const requiredSlugFields = slugFields.map((field) => ({ ...field, required: true }));

const titleFields = [
  { key: "titleAr", label: "Title AR" },
  { key: "titleEn", label: "Title EN" }
] satisfies CollectionConfig["formFields"];

export const featureCategoryConfig: CollectionConfig = contentConfig(
  {
    title: "Feature Categories",
    description: "Manage bilingual feature category metadata used by feature listings.",
    endpoint: "feature-categories",
    listFields: [
      { key: "nameAr", label: "Name AR" },
      { key: "nameEn", label: "Name EN" },
      { key: "slugAr", label: "Slug AR" },
      { key: "slugEn", label: "Slug EN" },
      { key: "ordering", label: "Order" }
    ],
    formFields: [
      { key: "nameAr", label: "Name AR", required: true },
      { key: "nameEn", label: "Name EN", required: true },
      ...requiredSlugFields,
      { key: "descriptionAr", label: "Description AR", kind: "textarea", clearable: true },
      { key: "descriptionEn", label: "Description EN", kind: "textarea", clearable: true },
      { key: "ordering", label: "Ordering", kind: "number" }
    ]
  },
  {
    title: "content.collections.featureCategories.title",
    description: "content.collections.featureCategories.description",
    empty: "content.collections.featureCategories.empty"
  }
);

export const blogPostConfig: CollectionConfig = contentConfig(
  {
    title: "Blog Posts",
    description:
      "Manage blog post metadata and rich text content while keeping routable pages in Pages Manager.",
    endpoint: "blog-posts",
    listFields: [
      { key: "titleEn", label: "Title EN" },
      { key: "slugEn", label: "Slug EN" },
      { key: "status", label: "Status" },
      { key: "scheduledAt", label: "Scheduled" },
      { key: "updatedAt", label: "Updated" }
    ],
    formFields: [
      ...titleFields,
      ...slugFields,
      { key: "pageId", label: "Linked page ID" },
      { key: "categoryId", label: "Category ID" },
      { key: "excerptAr", label: "Excerpt AR", kind: "textarea" },
      { key: "excerptEn", label: "Excerpt EN", kind: "textarea" },
      { key: "contentAr", label: "Content AR", kind: "richText" },
      { key: "contentEn", label: "Content EN", kind: "richText" },
      { key: "coverMediaId", label: "Cover image", kind: "media" },
      { key: "status", label: "Status", kind: "status" },
      { key: "publishedAt", label: "Published at ISO" },
      { key: "scheduledAt", label: "Scheduled at ISO" },
      { key: "canonicalUrlAr", label: "Canonical AR" },
      { key: "canonicalUrlEn", label: "Canonical EN" },
      { key: "indexable", label: "Indexable", kind: "boolean" }
    ]
  },
  {
    title: "content.collections.blogPosts.title",
    description: "content.collections.blogPosts.description",
    empty: "content.collections.blogPosts.empty"
  }
);

export const blogCategoryConfig: CollectionConfig = contentConfig(
  {
    title: "Blog Categories",
    description: "Manage bilingual blog categories.",
    endpoint: "blog-categories",
    listFields: [
      { key: "nameAr", label: "Name AR" },
      { key: "nameEn", label: "Name EN" },
      { key: "slugAr", label: "Slug AR" },
      { key: "slugEn", label: "Slug EN" },
      { key: "ordering", label: "Order" }
    ],
    formFields: [
      { key: "nameAr", label: "Name AR", required: true },
      { key: "nameEn", label: "Name EN", required: true },
      ...requiredSlugFields,
      { key: "ordering", label: "Ordering", kind: "number" }
    ]
  },
  {
    title: "content.collections.blogCategories.title",
    description: "content.collections.blogCategories.description",
    empty: "content.collections.blogCategories.empty"
  }
);

export const blogTagConfig: CollectionConfig = contentConfig(
  {
    ...blogCategoryConfig,
    title: "Blog Tags",
    description: "Manage bilingual blog tags.",
    endpoint: "blog-tags"
  },
  {
    title: "content.collections.blogTags.title",
    description: "content.collections.blogTags.description",
    empty: "content.collections.blogTags.empty"
  }
);

export const faqConfig: CollectionConfig = contentConfig(
  {
    title: "FAQs",
    description:
      "Manage independently authored Arabic and English answers, topic grouping, and an optional related destination.",
    endpoint: "faqs",
    listFields: [
      { key: "questionEn", label: "Question EN" },
      { key: "category.nameEn", label: "Category" },
      { key: "showOnHome", label: "Home" },
      { key: "status", label: "Status" },
      { key: "ordering", label: "Order" }
    ],
    formFields: [
      { key: "questionAr", label: "Question AR", required: true },
      { key: "questionEn", label: "Question EN", required: true },
      { key: "answerAr", label: "Answer AR", kind: "richText", required: true },
      { key: "answerEn", label: "Answer EN", kind: "richText", required: true },
      {
        key: "categoryId",
        label: "Category",
        kind: "relation",
        clearable: true,
        relation: {
          endpoint: "faq-categories",
          labelArKey: "nameAr",
          labelEnKey: "nameEn"
        }
      },
      { key: "relatedLabelAr", label: "Related action label AR", clearable: true },
      { key: "relatedLabelEn", label: "Related action label EN", clearable: true },
      {
        key: "relatedPageId",
        label: "Related internal page",
        kind: "relation",
        clearable: true,
        relation: {
          endpoint: "faq-link-pages",
          labelArKey: "titleAr",
          labelEnKey: "titleEn"
        }
      },
      {
        key: "relatedExternalLinkKey",
        label: "Related external-link key",
        clearable: true
      },
      { key: "showOnHome", label: "Show on home", kind: "boolean" },
      { key: "ordering", label: "Ordering", kind: "number" },
      { key: "status", label: "Status", kind: "status" }
    ],
    readinessRules: [
      {
        keys: ["categoryId"],
        label: "a category",
        labelKey: "content.readiness.category",
        mode: "all"
      }
    ]
  },
  {
    title: "content.collections.faqs.title",
    description: "content.collections.faqs.description",
    empty: "content.collections.faqs.empty"
  }
);

export const faqCategoryConfig: CollectionConfig = contentConfig(
  {
    title: "FAQ Categories",
    description:
      "Manage the ordered bilingual topic chips used by the public FAQ search and filter experience.",
    endpoint: "faq-categories",
    listFields: [
      { key: "nameEn", label: "Name EN" },
      { key: "nameAr", label: "Name AR" },
      { key: "key", label: "Stable key" },
      { key: "_count.items", label: "FAQs" },
      { key: "isActive", label: "Active" },
      { key: "ordering", label: "Order" }
    ],
    formFields: [
      { key: "nameAr", label: "Name AR", required: true },
      { key: "nameEn", label: "Name EN", required: true },
      { key: "key", label: "Stable key", required: true, immutableOnEdit: true },
      { key: "ordering", label: "Ordering", kind: "number" },
      {
        key: "isActive",
        label: "Active on public page",
        kind: "boolean",
        defaultValue: "true"
      }
    ]
  },
  {
    title: "content.collections.faqCategories.title",
    description: "content.collections.faqCategories.description",
    empty: "content.collections.faqCategories.empty"
  }
);

export const onboardingVideoConfig: CollectionConfig = contentConfig(
  {
    title: "Onboarding Videos",
    description:
      "Manage bilingual onboarding tutorials with a category, optional duration, thumbnail, and HTTPS or uploaded-video destination.",
    endpoint: "onboarding-videos",
    listFields: [
      { key: "titleEn", label: "Title EN" },
      { key: "category.nameEn", label: "Category" },
      { key: "isFeatured", label: "Featured" },
      { key: "durationSeconds", label: "Duration (seconds)" },
      { key: "status", label: "Status" },
      { key: "ordering", label: "Order" }
    ],
    formFields: [
      ...titleFields,
      { key: "descriptionAr", label: "Description AR", kind: "textarea" },
      { key: "descriptionEn", label: "Description EN", kind: "textarea" },
      { key: "ctaLabelAr", label: "Card CTA label AR", clearable: true },
      { key: "ctaLabelEn", label: "Card CTA label EN", clearable: true },
      {
        key: "categoryId",
        label: "Category",
        kind: "relation",
        clearable: true,
        relation: {
          endpoint: "onboarding-categories",
          labelArKey: "nameAr",
          labelEnKey: "nameEn"
        }
      },
      { key: "videoSourceUrl", label: "External HTTPS video URL", clearable: true },
      {
        key: "uploadedMediaId",
        label: "Uploaded video media",
        kind: "media",
        clearable: true,
        allowedMediaCategories: ["VIDEO"]
      },
      {
        key: "thumbnailMediaId",
        label: "Thumbnail",
        kind: "media",
        clearable: true,
        allowedMediaCategories: ["IMAGE", "OG_IMAGE"]
      },
      { key: "durationSeconds", label: "Duration in seconds", kind: "number", clearable: true },
      { key: "isFeatured", label: "Featured tutorial", kind: "boolean" },
      { key: "ordering", label: "Ordering", kind: "number" },
      { key: "status", label: "Status", kind: "status" }
    ],
    readinessRules: [
      {
        keys: ["videoSourceUrl", "uploadedMediaId"],
        label: "a playable video",
        labelKey: "content.readiness.playableVideo",
        mode: "any"
      },
      {
        keys: ["thumbnailMediaId"],
        label: "a thumbnail",
        labelKey: "content.readiness.thumbnail",
        mode: "all"
      },
      {
        keys: ["durationSeconds"],
        label: "a duration",
        labelKey: "content.readiness.duration",
        mode: "all"
      },
      {
        keys: ["categoryId"],
        label: "a category",
        labelKey: "content.readiness.category",
        mode: "all"
      }
    ]
  },
  {
    title: "content.collections.onboardingVideos.title",
    description: "content.collections.onboardingVideos.description",
    empty: "content.collections.onboardingVideos.empty"
  }
);

export const onboardingCategoryConfig: CollectionConfig = contentConfig(
  {
    title: "Onboarding Categories",
    description:
      "Manage the ordered bilingual category chips used by the public onboarding tutorial library.",
    endpoint: "onboarding-categories",
    listFields: [
      { key: "nameEn", label: "Name EN" },
      { key: "nameAr", label: "Name AR" },
      { key: "key", label: "Stable key" },
      { key: "_count.videos", label: "Videos" },
      { key: "isActive", label: "Active" },
      { key: "ordering", label: "Order" }
    ],
    formFields: [
      { key: "nameAr", label: "Name AR", required: true },
      { key: "nameEn", label: "Name EN", required: true },
      { key: "key", label: "Stable key", required: true, immutableOnEdit: true },
      { key: "ordering", label: "Ordering", kind: "number" },
      {
        key: "isActive",
        label: "Active on public page",
        kind: "boolean",
        defaultValue: "true"
      }
    ]
  },
  {
    title: "content.collections.onboardingCategories.title",
    description: "content.collections.onboardingCategories.description",
    empty: "content.collections.onboardingCategories.empty"
  }
);

export const pricingPlanConfig: CollectionConfig = {
  title: "Pricing Plans",
  description: "Manage pricing plans. Phase 3B warns if active plan count is not exactly three.",
  endpoint: "pricing-plans",
  listFields: [
    { key: "nameEn", label: "Plan EN" },
    { key: "monthlyPrice", label: "Monthly" },
    { key: "yearlyPrice", label: "Yearly" },
    { key: "isMostPopular", label: "Popular" },
    { key: "status", label: "Status" }
  ],
  formFields: [
    { key: "nameAr", label: "Name AR", required: true },
    { key: "nameEn", label: "Name EN", required: true },
    { key: "descriptionAr", label: "Description AR", kind: "textarea" },
    { key: "descriptionEn", label: "Description EN", kind: "textarea" },
    { key: "monthlyPrice", label: "Monthly price" },
    { key: "yearlyPrice", label: "Yearly price" },
    { key: "monthlyPriceBeforeDiscount", label: "Monthly before discount" },
    { key: "yearlyPriceBeforeDiscount", label: "Yearly before discount" },
    { key: "currency", label: "Currency/TBD" },
    { key: "isMostPopular", label: "Most popular", kind: "boolean" },
    { key: "ordering", label: "Ordering", kind: "number" },
    { key: "ctaLabelAr", label: "CTA label AR" },
    { key: "ctaLabelEn", label: "CTA label EN" },
    { key: "ctaExternalLinkKey", label: "CTA external link key" },
    { key: "featuresJson", label: "Features JSON", kind: "json" },
    { key: "status", label: "Status", kind: "status" }
  ]
};

export const pricingModuleConfig: CollectionConfig = {
  title: "Pricing Modules",
  titleKey: "pricing.modules.title",
  description: "Manage modules displayed inside pricing plan cards and comparison rows.",
  descriptionKey: "pricing.modules.description",
  emptyTitleKey: "pricing.modules.empty",
  endpoint: "pricing-modules",
  listFields: [
    {
      key: "nameEn",
      label: "Module EN",
      labelKey: "pricing.modules.fields.nameEn"
    },
    {
      key: "tooltipEn",
      label: "Tooltip EN",
      labelKey: "pricing.modules.fields.tooltipEn"
    },
    {
      key: "ordering",
      label: "Order",
      labelKey: "pricing.modules.fields.ordering"
    }
  ],
  formFields: [
    {
      key: "nameAr",
      label: "Name AR",
      labelKey: "pricing.modules.fields.nameAr",
      groupLabelKey: "content.fieldGroups.name",
      required: true
    },
    {
      key: "nameEn",
      label: "Name EN",
      labelKey: "pricing.modules.fields.nameEn",
      groupLabelKey: "content.fieldGroups.name",
      required: true
    },
    {
      key: "iconMediaId",
      label: "Icon media",
      labelKey: "pricing.modules.fields.iconMediaId",
      kind: "media"
    },
    {
      key: "tooltipAr",
      label: "Tooltip AR",
      labelKey: "pricing.modules.fields.tooltipAr",
      groupLabelKey: "pricing.modules.fields.tooltip",
      kind: "textarea"
    },
    {
      key: "tooltipEn",
      label: "Tooltip EN",
      labelKey: "pricing.modules.fields.tooltipEn",
      groupLabelKey: "pricing.modules.fields.tooltip",
      kind: "textarea"
    },
    {
      key: "ordering",
      label: "Ordering",
      labelKey: "pricing.modules.fields.ordering",
      kind: "number"
    }
  ]
};

export const pricingComparisonConfig: CollectionConfig = {
  title: "Pricing Comparison Table",
  description:
    "Manage comparison table rows. Values are stored as JSON keyed by plan ID or plan key.",
  endpoint: "pricing-comparison-rows",
  listFields: [
    { key: "labelEn", label: "Row EN" },
    { key: "values", label: "Values" },
    { key: "ordering", label: "Order" }
  ],
  formFields: [
    { key: "labelAr", label: "Label AR", required: true },
    { key: "labelEn", label: "Label EN", required: true },
    { key: "group", label: "Group/category" },
    { key: "tooltipAr", label: "Tooltip AR", kind: "textarea" },
    { key: "tooltipEn", label: "Tooltip EN", kind: "textarea" },
    { key: "values", label: "Plan values JSON", kind: "json", required: true },
    { key: "ordering", label: "Ordering", kind: "number" }
  ]
};
