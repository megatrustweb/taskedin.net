type NavigationTarget = { id: string };

type FooterNavigationReference = {
  id: string;
  label: { ar: string; en: string };
  navigationItemId: string;
};

type FooterNavigationGroup = {
  id: string;
  title: { ar: string; en: string };
  items: FooterNavigationReference[];
};

function navigationReference(
  navigationByLabel: ReadonlyMap<string, NavigationTarget>,
  id: string,
  label: { ar: string; en: string },
  navigationLabel: string
): FooterNavigationReference {
  const navigationItemId = navigationByLabel.get(navigationLabel)?.id;
  if (!navigationItemId) {
    throw new Error(`Footer navigation target was not seeded: ${navigationLabel}`);
  }
  return { id, label, navigationItemId };
}

export function buildLegacyPublicFooterNavigationGroups(
  navigationByLabel: ReadonlyMap<string, NavigationTarget>
): FooterNavigationGroup[] {
  const item = (id: string, label: { ar: string; en: string }, navigationLabel: string) =>
    navigationReference(navigationByLabel, id, label, navigationLabel);

  return [
    {
      id: "footer-product",
      title: { ar: "المنتج", en: "Product" },
      items: [
        item("footer-features", { ar: "المميزات", en: "Features" }, "Features"),
        item("footer-pricing", { ar: "الأسعار", en: "Pricing" }, "Pricing"),
        item(
          "footer-onboarding-product",
          { ar: "التعريف بالاستخدام", en: "Onboarding" },
          "Onboarding"
        )
      ]
    },
    {
      id: "footer-company",
      title: { ar: "الشركة", en: "Company" },
      items: [
        item("footer-about", { ar: "من نحن", en: "About Us" }, "About"),
        item("footer-blogs", { ar: "المدونة", en: "Blogs" }, "Blogs"),
        item("footer-contact", { ar: "تواصل معنا", en: "Contact" }, "Contact")
      ]
    },
    {
      id: "footer-resources",
      title: { ar: "المصادر", en: "Resources" },
      items: [
        item("footer-faqs", { ar: "الأسئلة الشائعة", en: "Help Center" }, "FAQs"),
        item("footer-blog-resource", { ar: "المقالات", en: "Blog" }, "Blogs"),
        item("footer-contact-resource", { ar: "الدعم", en: "Support" }, "Contact")
      ]
    },
    {
      id: "footer-explore",
      title: { ar: "استكشف", en: "Explore" },
      items: [
        item("footer-home", { ar: "الرئيسية", en: "Home" }, "Home"),
        item("footer-features-explore", { ar: "المميزات", en: "Features" }, "Features"),
        item("footer-pricing-explore", { ar: "الأسعار", en: "Pricing" }, "Pricing")
      ]
    }
  ];
}

export function buildEarlierPublicFooterNavigationGroups(
  navigationByLabel: ReadonlyMap<string, NavigationTarget>
): FooterNavigationGroup[] {
  const item = (id: string, label: { ar: string; en: string }, navigationLabel: string) =>
    navigationReference(navigationByLabel, id, label, navigationLabel);

  return [
    {
      id: "footer-features",
      title: { ar: "المميزات", en: "Features" },
      items: [
        item("footer-features-overview", { ar: "كل المميزات", en: "All Features" }, "Features"),
        item(
          "footer-detailed-reports",
          { ar: "لوحات المعلومات والتقارير التفصيلية", en: "Dashboards & Detailed Reports" },
          "Dashboards & Detailed Reports"
        ),
        item(
          "footer-task-project-management",
          { ar: "إدارة المهام والمشاريع", en: "Task & Project Management" },
          "Task & Project Management"
        ),
        item("footer-features-pricing", { ar: "الأسعار", en: "Pricing" }, "Pricing")
      ]
    },
    {
      id: "footer-quick-links",
      title: { ar: "روابط سريعة", en: "Quick Links" },
      items: [
        item("footer-quick-home", { ar: "الرئيسية", en: "Home" }, "Home"),
        item("footer-quick-pricing", { ar: "الأسعار", en: "Pricing" }, "Pricing"),
        item("footer-quick-onboarding", { ar: "ابدأ الاستخدام", en: "Onboarding" }, "Onboarding"),
        item("footer-quick-contact", { ar: "تواصل معنا", en: "Contact" }, "Contact")
      ]
    },
    {
      id: "footer-company",
      title: { ar: "الشركة", en: "Company" },
      items: [
        item("footer-company-about", { ar: "من نحن", en: "About Us" }, "About"),
        item("footer-company-blogs", { ar: "المدونة", en: "Blogs" }, "Blogs"),
        item("footer-company-contact", { ar: "تواصل معنا", en: "Contact" }, "Contact")
      ]
    },
    {
      id: "footer-resources",
      title: { ar: "المصادر", en: "Resources" },
      items: [
        item("footer-resource-faqs", { ar: "الأسئلة الشائعة", en: "Help Center" }, "FAQs"),
        item(
          "footer-resource-onboarding",
          { ar: "دليل الاستخدام", en: "Onboarding" },
          "Onboarding"
        ),
        item("footer-resource-blog", { ar: "المقالات", en: "Blog" }, "Blogs"),
        item("footer-resource-support", { ar: "الدعم", en: "Support" }, "Contact")
      ]
    }
  ];
}

export function buildPreviousPublicFooterNavigationGroups(
  navigationByLabel: ReadonlyMap<string, NavigationTarget>
): FooterNavigationGroup[] {
  const item = (id: string, label: { ar: string; en: string }, navigationLabel: string) =>
    navigationReference(navigationByLabel, id, label, navigationLabel);

  return [
    {
      id: "footer-features",
      title: { ar: "المميزات", en: "Features" },
      items: [
        item("footer-features-overview", { ar: "كل المميزات", en: "All Features" }, "Features"),
        item(
          "footer-smart-dashboards",
          { ar: "لوحات متابعة ذكية", en: "Smart Dashboards" },
          "Smart Dashboards"
        ),
        item(
          "footer-task-execution",
          { ar: "متابعة تنفيذ المهام", en: "Task Execution Tracking" },
          "Task Execution Tracking"
        ),
        item("footer-features-pricing", { ar: "الأسعار", en: "Pricing" }, "Pricing")
      ]
    },
    ...buildEarlierPublicFooterNavigationGroups(navigationByLabel).slice(1)
  ];
}

const footerColumns = [
  {
    id: "footer-platform",
    title: { ar: "المنصة", en: "Platform" },
    items: [
      ["home", "الرئيسية", "Home", "Home"],
      ["features-overview", "كل المميزات", "All features", "Features"],
      ["pricing", "الأسعار", "Pricing", "Pricing"],
      ["about", "من نحن", "About us", "About"]
    ]
  },
  {
    id: "footer-work",
    title: { ar: "إدارة العمل", en: "Work management" },
    items: [
      [
        "task-project-management",
        "المهام والمشاريع",
        "Tasks & projects",
        "Task & Project Management"
      ],
      ["checklists", "قوائم التحقق", "Checklists", "Checklists & Recurring Work"],
      ["goals", "الأهداف", "Goals", "Goals & Responsibilities"],
      ["meetings", "الاجتماعات", "Meetings", "Meetings & Decisions"]
    ]
  },
  {
    id: "footer-performance",
    title: { ar: "متابعة الأداء", en: "Performance" },
    items: [
      ["workload", "أعباء العمل", "Workload", "Workload & Capacity Planning"],
      ["time-tracking", "تتبّع الوقت", "Time tracking", "Time Tracking"],
      ["detailed-reports", "التقارير", "Reports", "Dashboards & Detailed Reports"],
      ["team-performance", "أداء الفريق", "Team performance", "Team Performance"]
    ]
  },
  {
    id: "footer-resources",
    title: { ar: "المصادر والدعم", en: "Resources" },
    items: [
      ["resource-onboarding", "دليل البداية", "Getting started", "Onboarding"],
      ["resource-blog", "المدونة", "Blog", "Blogs"],
      ["resource-faqs", "الأسئلة الشائعة", "FAQs", "FAQs"],
      ["contact", "تواصل معنا", "Contact us", "Contact"]
    ]
  }
] as const;

export const publicFooterNavigationLabels = footerColumns.flatMap(({ items }) =>
  items.map(([, , , navigationLabel]) => navigationLabel)
);

export function buildPublicFooterNavigationGroups(
  navigationByLabel: ReadonlyMap<string, NavigationTarget>
): FooterNavigationGroup[] {
  return footerColumns.map(({ id, title, items }) => ({
    id,
    title,
    items: items.map(([key, ar, en, target]) =>
      navigationReference(navigationByLabel, `footer-${key}`, { ar, en }, target)
    )
  }));
}
