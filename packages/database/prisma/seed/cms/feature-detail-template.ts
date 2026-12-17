import type { Prisma } from "@taskedin/database/client";
import type { FeatureDetailLayout } from "../../../../shared-types-validation/src/feature-detail-templates.ts";
import type { PublicFeatureDetailKey } from "../public-feature-detail-types.ts";
import {
  buildPublicFeatureDetailWidgets,
  publicFeatureDetailSeeds
} from "../public-feature-details.ts";
import { blockCatalog } from "./block-catalog.ts";
import { templateCatalog } from "./templates.ts";

type FeatureBlockSource = Record<"contentAr" | "contentEn" | "config", Prisma.InputJsonObject>;

export type FeatureTemplateReferences = {
  pages: ReadonlyMap<string, { id: string }>;
  mediaIds: Readonly<Record<string, string>>;
};

// The block catalogue is registered before pages or media exist. Only this
// bootstrap pass uses selection handles for the required card references.
const unboundMedia = {
  "home-hero-browser": "draft-select-media-hero",
  "home-showcase-card-1": "draft-select-media-1",
  "home-showcase-card-2": "draft-select-media-2",
  "home-showcase-card-3": "draft-select-media-3"
};

function checklistGuide(mediaId?: string): FeatureBlockSource {
  function body(tocLabel: string, intro: string, alt: string, caption: string, steps: string) {
    return mediaId
      ? { tocLabel, html: intro, figures: [{ mediaId, alt, caption, html: steps }] }
      : { tocLabel, html: intro + steps };
  }

  return {
    contentAr: body(
      "في هذا الدليل",
      "<h2>جهّز قائمة لتسليم الوردية</h2><p>قبل نهاية الوردية، يحتاج الفريق التالي إلى معرفة ما اكتمل وما ينتظر متابعة. أنشئ في Taskedin مهمة لتسليم الوردية وأضف إليها قائمة تحقق.</p><ul><li>راجع الطلبات المفتوحة.</li><li>أرفق أحدث تقرير.</li><li>حدّد المسؤول عن كل طلب متبقٍّ.</li></ul>",
      "لوحة مهام تعرض التقويم وحالة الإنجاز",
      "راجع مواعيد المهام وما اكتمل قبل التسليم.",
      "<h2>اضبط التكرار وراجع أول تسليم</h2><ol><li>اختر موعد التكرار الذي يناسب جدول الفريق.</li><li>أسند المهمة إلى مسؤول التسليم وحدّد موعدها.</li><li>اطلب من الفريق التالي مراجعة القائمة بعد أول وردية.</li></ol><h2>حسّن القائمة</h2><p>إذا احتاج زميلك إلى سؤال إضافي عن طلب مفتوح، أضف إلى القائمة خطوة توضّح آخر إجراء ومن سيتابعه.</p>"
    ),
    contentEn: body(
      "In this guide",
      "<h2>Prepare a shift handover checklist</h2><p>The next shift needs to know what is complete and what still needs attention. Create a handover task in Taskedin and add a checklist.</p><ul><li>Review outstanding requests.</li><li>Attach the latest report.</li><li>Name an owner for each open request.</li></ul>",
      "Task board with a calendar and completion status",
      "Review due dates and completed work before the handover.",
      "<h2>Schedule the handover</h2><ol><li>Choose a repeat schedule that fits the team’s shifts.</li><li>Assign the task to the shift lead and set a due date.</li><li>Ask the next shift to review the checklist after the first handover.</li></ol><h2>Refine the checklist</h2><p>If a teammate has to ask about an open request, add a step to record the last action and who will follow up.</p>"
    ),
    config: { showToc: true, showCopyLink: true }
  };
}

export function featureDetailDefaults(
  layout: FeatureDetailLayout,
  references?: FeatureTemplateReferences
) {
  const key = layout === "v2" ? "task-checklists-recurring-tasks" : "project-task-management";
  const seed = publicFeatureDetailSeeds.find((entry) => entry.key === key);
  if (!seed) throw new Error(`Missing Feature Detail starter for ${key}.`);

  const related = new Map<PublicFeatureDetailKey, string>();
  for (const [index, feature] of seed.relatedFeatureKeys.entries()) {
    const pageId = references
      ? references.pages.get(`features/${feature}`)?.id
      : `draft-select-feature-${index + 1}`;
    if (!pageId) throw new Error(`Missing related Feature Page for ${feature}.`);
    related.set(feature, pageId);
  }

  const defaults = new Map<string, FeatureBlockSource>();
  const widgets = buildPublicFeatureDetailWidgets(
    seed,
    references?.mediaIds ?? unboundMedia,
    related
  );
  for (const widget of widgets) {
    defaults.set(widget.key, {
      contentAr: widget.contentAr as Prisma.InputJsonObject,
      contentEn: widget.contentEn as Prisma.InputJsonObject,
      config: {
        ...widget.config,
        ...(!references && widget.key === "feature_detail_hero" ? { featureDetail: {} } : {}),
        // The V2 guide stands alone. Neighboring blocks must not join the legacy guide rail.
        featureDetailLayout: "v1"
      }
    });
  }
  defaults.set("feature_guide", checklistGuide(references?.mediaIds["home-showcase-card-3"]));
  return defaults;
}

export function featureTemplateSections(
  { key, layout }: { key: string; layout: FeatureDetailLayout },
  references?: FeatureTemplateReferences
) {
  const orderedKeys = templateCatalog.find((entry) => entry.key === key)?.defaultRendererKeys;
  if (!orderedKeys) throw new Error(`Missing Feature Detail template order for ${layout}.`);
  const defaults = featureDetailDefaults(layout, references);
  return orderedKeys.map((rendererKey) => {
    const block = blockCatalog.find(
      (entry) => entry.purpose === "FEATURE_DETAIL" && entry.rendererKey === rendererKey
    );
    const source = defaults.get(rendererKey);
    if (!block || !source) throw new Error(`Missing Feature Detail block for ${rendererKey}.`);
    return { block, source };
  });
}
