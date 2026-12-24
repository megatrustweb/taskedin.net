import type { PublicFeaturesIndexWidgetSeed } from "./public-features.ts";

// Reuse registered Blocks. Each page/template gets its own editable snapshot.
export function featureWorkflowSections(devicesMediaId?: string): PublicFeaturesIndexWidgetSeed[] {
  return [
    {
      key: "rich_text",
      ordering: 2,
      status: "ACTIVE",
      contentEn: {
        eyebrow: "A team workflow",
        title: "Turn a meeting into a delivery plan",
        description:
          "Your team has agreed to launch a new service. Give the next shift a clear handover, even if they missed the meeting.",
        bullets: [
          { id: "context", iconKey: "target", label: "One place for decisions and files" },
          { id: "team", iconKey: "users", label: "An owner for every deliverable" },
          {
            id: "report",
            iconKey: "bar-chart-2",
            label: "Progress you can check before the next call"
          }
        ],
        steps: [
          {
            id: "decide",
            label: "Record the launch decision",
            description: "Add the agreed scope and the launch brief to the meeting notes."
          },
          {
            id: "plan",
            label: "Divide the work",
            description:
              "Assign tasks for the announcement, setup and final review. Give each a due date."
          },
          {
            id: "follow",
            label: "Review what’s left",
            description:
              "Open the project report to spot overdue tasks and agree on the next handover."
          }
        ]
      },
      contentAr: {
        eyebrow: "مثال من يوم العمل",
        title: "حوّل قرارات الاجتماع إلى خطة تنفيذ",
        description:
          "اتفق فريقك على إطلاق خدمة جديدة. جهّز كل ما تحتاجه الوردية التالية لمواصلة العمل، حتى لو لم تحضر الاجتماع.",
        bullets: [
          { id: "context", iconKey: "target", label: "القرارات والملفات في مكان واحد" },
          { id: "team", iconKey: "users", label: "مسؤول واضح عن كل مهمة" },
          { id: "report", iconKey: "bar-chart-2", label: "تقرير بالتقدّم قبل الاجتماع التالي" }
        ],
        steps: [
          {
            id: "decide",
            label: "سجّل قرار الإطلاق",
            description: "دوّن نطاق الخدمة المتفق عليه وأرفق خطة الإطلاق بمحضر الاجتماع."
          },
          {
            id: "plan",
            label: "وزّع المهام",
            description:
              "حدّد المسؤول عن الإعلان والتجهيز والمراجعة النهائية، واختر موعد تسليم لكل مهمة."
          },
          {
            id: "follow",
            label: "راجع ما تبقّى",
            description:
              "افتح تقرير المشروع لتعرف المهام المتأخرة وتتفق مع الفريق على ما سيُسلّم للوردية التالية."
          }
        ]
      },
      config: {
        presentation: {
          widgetKey: "rich_text",
          preset: "aboutStory",
          alignment: "start",
          background: "soft",
          density: "spacious",
          layout: "split",
          intensity: 35,
          motion: "reveal",
          mediaPosition: "end",
          windowBehavior: {
            compact: { layout: "stack", density: "comfortable", mediaPosition: "end" },
            medium: { layout: "stack", density: "comfortable", mediaPosition: "end" }
          }
        }
      }
    },
    {
      key: "app_store_links",
      ordering: 3,
      status: "ACTIVE",
      contentEn: {
        title: "Follow the work from your phone",
        description:
          "Review task updates, add a comment or check a deadline on your way to the next meeting.",
        mediaAlt: "The Taskedin workspace on desktop, tablet and mobile",
        primaryCtaLabel: "Download for iOS",
        secondaryCtaLabel: "Get it on Android"
      },
      contentAr: {
        title: "تابع سير العمل من هاتفك",
        description:
          "راجع آخر تحديثات المهام، أو اكتب تعليقًا، أو تأكد من موعد التسليم وأنت في طريقك للاجتماع التالي.",
        mediaAlt: "مساحة عمل Taskedin على الكمبيوتر والجهاز اللوحي والهاتف",
        primaryCtaLabel: "تحميل للآيفون",
        secondaryCtaLabel: "تحميل لأندرويد"
      },
      config: {
        ...(devicesMediaId ? { mediaId: devicesMediaId } : {}),
        appStoreExternalLinkKey: "app_store",
        googlePlayExternalLinkKey: "google_play",
        primaryCtaExternalLinkKey: "app_store",
        secondaryCtaExternalLinkKey: "google_play",
        presentation: {
          widgetKey: "app_store_links",
          preset: "storeDownload",
          alignment: "center",
          background: "none",
          density: "comfortable",
          layout: "default",
          intensity: 40,
          motion: "reveal",
          mediaPosition: "none"
        }
      }
    }
  ];
}
