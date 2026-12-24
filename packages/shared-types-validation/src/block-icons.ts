/** Stable CMS values. Keep the React bindings in the apps so validation stays UI-free. */
export const blockIconKeys = [
  "badge-check",
  "analytics",
  "automation",
  "calendar",
  "cloud",
  "database",
  "messaging",
  "plug",
  "activity",
  "bar-chart-2",
  "calendar-check",
  "check-square",
  "clipboard-list",
  "globe",
  "layers",
  "lock",
  "message-square",
  "server",
  "settings",
  "shield",
  "sliders",
  "target",
  "users",
  "aperture",
  "boxes",
  "circle",
  "compass",
  "hexagon",
  "mountain",
  "orbit",
  "sparkles",
  "waves",
  "grid",
  "play",
  "tag",
  "contact",
  "delivery",
  "document",
  "help",
  "privacy",
  "returns",
  "terms",
  "award",
  "bell",
  "book",
  "briefcase",
  "building",
  "camera",
  "chart",
  "check",
  "circle-check",
  "clock",
  "code",
  "credit-card",
  "download",
  "eye",
  "file",
  "filter",
  "flag",
  "folder",
  "gift",
  "growth",
  "handshake",
  "headset",
  "heart",
  "home",
  "image",
  "key",
  "laptop",
  "lightbulb",
  "link",
  "list-checks",
  "location",
  "medal",
  "monitor",
  "network",
  "phone",
  "puzzle",
  "refresh",
  "rocket",
  "search",
  "send",
  "share",
  "smartphone",
  "star",
  "stopwatch",
  "thumbs-up",
  "trophy",
  "upload",
  "user",
  "video",
  "wallet",
  "kanban",
  "gantt-chart",
  "calendar-range",
  "alarm-clock",
  "workflow",
  "milestone",
  "list-ordered",
  "list-filter",
  "calendar-clock",
  "clipboard-check",
  "file-check",
  "notebook-pen",
  "file-chart",
  "presentation",
  "user-check",
  "contact-card",
  "building-office",
  "fingerprint",
  "scan-qr",
  "video-call",
  "messages",
  "calendar-plus",
  "mail",
  "inbox",
  "bot",
  "brain-circuit",
  "file-signature",
  "chart-line",
  "timer-off",
  "folder-open",
  "zap"
] as const;
export type BlockIconKey = (typeof blockIconKeys)[number];

const allowed: ReadonlySet<string> = new Set(blockIconKeys);

export function isBlockIconKey(value: unknown): value is BlockIconKey {
  return typeof value === "string" && allowed.has(value);
}

// Existing sections without a collection retain their original symbols. An explicit [] hides all.
export const heroAccentDefaults = {
  aboutHero: [
    { id: "work", iconKey: "clipboard-list" },
    { id: "team", iconKey: "users" },
    { id: "insights", iconKey: "bar-chart-2" }
  ],
  contactHero: [
    { id: "conversation", iconKey: "messages" },
    { id: "email", iconKey: "mail" }
  ]
} as const satisfies Record<string, readonly { id: string; iconKey: BlockIconKey }[]>;

const pricingIcons = new Map<string, BlockIconKey>([
  ["tasks & projects", "list-checks"],
  ["tasks", "list-checks"],
  ["المهام والمشاريع", "list-checks"],
  ["meetings & decisions", "calendar-check"],
  ["الاجتماعات والقرارات", "calendar-check"],
  ["time & workload", "clock"],
  ["الوقت وأحمال العمل", "clock"],
  ["workflows & approvals", "automation"],
  ["مسارات العمل والموافقات", "automation"],
  ["reports & insights", "bar-chart-2"],
  ["reports", "bar-chart-2"],
  ["التقارير والرؤى", "bar-chart-2"],
  ["team performance", "users"],
  ["teams", "users"],
  ["أداء الفريق", "users"],
  ["integrations", "plug"],
  ["التكاملات", "plug"],
  ["governance & support", "privacy"],
  ["support", "privacy"],
  ["الحوكمة والدعم", "privacy"]
]);

export function resolvePricingModuleIcon(item: {
  nameAr: string;
  nameEn: string;
  iconKey?: string | null;
}): BlockIconKey {
  if (isBlockIconKey(item.iconKey)) return item.iconKey;
  return (
    pricingIcons.get(item.nameEn.trim().toLowerCase()) ??
    pricingIcons.get(item.nameAr.trim()) ??
    "boxes"
  );
}
