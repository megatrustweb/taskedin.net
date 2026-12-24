import { MAX_PUBLISHED_PRICING_PLANS } from "@taskedin/shared-types-validation";
import {
  adminDomainLabelKeys,
  formatAdminDomainLabel,
  type AdminDomainLabel
} from "../../i18n/domain-labels";
import type { AdminMessageKey, AdminPluralKey } from "../../i18n/messages/catalog";
import type { AdminTranslator } from "../../i18n/translator";
import type {
  DashboardAttentionKey,
  DashboardContentKey,
  DashboardOverview,
  DashboardRange
} from "../../lib/types";

export const dashboardContentLabelKeys = {
  blog: "dashboard.content.blog",
  faqs: "dashboard.content.faqs",
  onboarding: "dashboard.content.onboarding",
  pages: "dashboard.content.pages",
  pricing: "dashboard.content.pricing"
} as const satisfies Record<DashboardContentKey, AdminMessageKey>;

export function formatDashboardContentLabel(
  key: DashboardContentKey,
  translator: Pick<AdminTranslator, "t">
) {
  return translator.t(dashboardContentLabelKeys[key]);
}

export function getDashboardFirstName(displayName?: string | null, fallback = "Admin") {
  return displayName?.trim().split(/\s+/)[0] || fallback;
}

export const dashboardRangeLabelKeys = {
  7: "dashboard.range.7",
  30: "dashboard.range.30",
  90: "dashboard.range.90"
} as const satisfies Record<DashboardRange, AdminMessageKey>;

export function formatDashboardRange(
  range: DashboardRange,
  translator: Pick<AdminTranslator, "number" | "t">
) {
  return translator.t(dashboardRangeLabelKeys[range], { count: translator.number(range) });
}

type AttentionLabelConfig = {
  titleKey: AdminMessageKey;
  descriptionKey: AdminMessageKey | AdminPluralKey;
  plural: boolean;
};

export const dashboardAttentionLabelKeys = {
  "blog-drafts": {
    titleKey: "dashboard.attention.blogDrafts.title",
    descriptionKey: "dashboard.attention.blogDrafts.description",
    plural: true
  },
  "failed-syncs": {
    titleKey: "dashboard.attention.failedSyncs.title",
    descriptionKey: "dashboard.attention.failedSyncs.description",
    plural: true
  },
  "new-requests": {
    titleKey: "dashboard.attention.newRequests.title",
    descriptionKey: "dashboard.attention.newRequests.description",
    plural: true
  },
  "page-drafts": {
    titleKey: "dashboard.attention.pageDrafts.title",
    descriptionKey: "dashboard.attention.pageDrafts.description",
    plural: true
  },
  "pricing-readiness": {
    titleKey: "dashboard.attention.pricingReadiness.title",
    descriptionKey: "dashboard.attention.pricingReadiness.description",
    plural: false
  }
} as const satisfies Record<DashboardAttentionKey, AttentionLabelConfig>;

export function formatDashboardAttention(
  item: DashboardOverview["attention"][number],
  translator: Pick<AdminTranslator, "number" | "plural" | "t">
) {
  const config = dashboardAttentionLabelKeys[item.key];
  const description = config.plural
    ? translator.plural(config.descriptionKey, item.count)
    : translator.t(config.descriptionKey, {
        count: translator.number(item.count),
        target: translator.number(item.target ?? MAX_PUBLISHED_PRICING_PLANS)
      });
  return { title: translator.t(config.titleKey), description };
}

export interface DashboardQuickAction {
  key: string;
  titleKey: AdminMessageKey;
  descriptionKey: AdminMessageKey;
  href: string;
  permission: string;
}

const quickActions: DashboardQuickAction[] = [
  {
    key: "new-page",
    titleKey: "dashboard.quickActions.newPage.title",
    descriptionKey: "dashboard.quickActions.newPage.description",
    href: "/pages/new",
    permission: "pages.write"
  },
  {
    key: "upload-media",
    titleKey: "dashboard.quickActions.uploadMedia.title",
    descriptionKey: "dashboard.quickActions.uploadMedia.description",
    href: "/media/new",
    permission: "media.write"
  },
  {
    key: "new-blog-post",
    titleKey: "dashboard.quickActions.newBlogPost.title",
    descriptionKey: "dashboard.quickActions.newBlogPost.description",
    href: "/blogs/new",
    permission: "blog.write"
  },
  {
    key: "review-requests",
    titleKey: "dashboard.quickActions.reviewRequests.title",
    descriptionKey: "dashboard.quickActions.reviewRequests.description",
    href: "/forms/requests",
    permission: "forms.read"
  },
  {
    key: "manage-pricing",
    titleKey: "dashboard.quickActions.managePricing.title",
    descriptionKey: "dashboard.quickActions.managePricing.description",
    href: "/pricing/plans",
    permission: "pricing.write"
  },
  {
    key: "branding",
    titleKey: "dashboard.quickActions.branding.title",
    descriptionKey: "dashboard.quickActions.branding.description",
    href: "/settings/branding",
    permission: "branding.write"
  }
];

export function getDashboardQuickActions(permissions: readonly string[]) {
  return quickActions.filter((action) => permissions.includes(action.permission));
}

export function formatDashboardAction(action: string, translator: Pick<AdminTranslator, "t">) {
  const domainValue = `auditAction.${action}`;
  if (domainValue in adminDomainLabelKeys) {
    return formatAdminDomainLabel(domainValue as AdminDomainLabel, translator);
  }
  return action;
}

export function isKnownDashboardAction(action: string) {
  return `auditAction.${action}` in adminDomainLabelKeys;
}
