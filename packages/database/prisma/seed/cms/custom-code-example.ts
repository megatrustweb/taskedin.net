import {
  customCodeWriteSchema,
  defaultCustomCodeConfig
} from "../../../../shared-types-validation/src/custom-code.ts";

import { landingStyles as css } from "./custom-code-example-style.ts";

// The editor receives complete, independent HTML for each language. These
// literals only assemble the seed, with no runtime templating or remote assets.
function landing(language: "ar" | "en") {
  const t = (ar: string, en: string) => (language === "ar" ? ar : en);
  return `<main class="studio">
  <section class="intro pair">
    <div>
      <p class="label"><b>Taskedin</b> ${t("مشاريع العملاء", "Client projects")}</p>
      <h1>${t("من أول اجتماع إلى", "From first brief to")} <em>${t("التسليم النهائي", "final delivery")}</em></h1>
      <p>${t("تابع إطلاق هوية بصرية في تاسكدين. حوّل طلبات العميل إلى مهام وحدّد موعداً لكل مراجعة.", "Follow a brand launch in Taskedin. Assign each task and set a date for every review.")}</p>
      <details class="action">
        <summary>${t("اعرض طلب العميل", "Read the client brief")}</summary>
        <p>${t("نحتاج نسختين من الشعار، للخلفيات الفاتحة والداكنة. نراجع التصوّر يوم الثلاثاء ونستلم ملفات التصميم الأصلية يوم الخميس.", "We need two logo versions for light and dark backgrounds. Let’s review the concepts on Tuesday and collect the source files on Thursday.")}</p>
      </details>
    </div>
    <aside class="board">
      <div class="head">
        <span>${t("نموذج مشروع", "Sample project")}</span>
        <span class="people" aria-hidden="true"><i>${t("ع", "A")}</i><i>${t("م", "M")}</i><i>${t("ل", "L")}</i></span>
      </div>
      <strong>${t("إطلاق هوية بصرية", "Brand identity launch")}</strong>
      <div class="meter" aria-hidden="true"></div>
      <ul>
        <li><i></i>${t("محضر الاجتماع", "Meeting brief")}<small>${t("مكتمل", "Done")}</small></li>
        <li><i></i>${t("التصور الأول", "First concept")}<small>${t("قيد التصميم", "In design")}</small></li>
        <li><i></i>${t("مراجعة العميل", "Client review")}<small>${t("مجدول", "Scheduled")}</small></li>
      </ul>
    </aside>
  </section>

  <section class="plan">
    <p class="label">${t("تخطيط المشروع", "Project setup")}</p>
    <h2>${t("ثلاثة قرارات قبل بدء العمل", "Three decisions before you start")}</h2>
    <ol>
      <li><strong>${t("ما المطلوب؟", "What’s in scope?")}</strong>${t("أضف ملف الهوية وأمثلة من أعمال العميل إلى مساحة المشروع.", "Add the brand brief and examples of previous work to the project.")}</li>
      <li><strong>${t("من المسؤول؟", "Who owns it?")}</strong>${t("أسند التصور الأول للمصمم وحدّد من سيراجع النسخة.", "Assign the concept to a designer and name the reviewer.")}</li>
      <li><strong>${t("متى نراجع؟", "When do we review?")}</strong>${t("حدّد موعداً للمراجعة الداخلية قبل عرض النسخة على العميل.", "Set an internal review date ahead of the client presentation.")}</li>
    </ol>
  </section>

  <section class="notes pair">
    <div>
      <p class="label">${t("الاجتماعات", "Meetings")}</p>
      <h2>${t("حوّل محضر الاجتماع إلى مهمة", "Turn meeting notes into a task")}</h2>
      <p>${t("احتفظ بطلب العميل مع المهمة ليعرف المصمم سبب التعديل عند فتحها.", "Keep the client’s request with the task so the designer knows why the change matters.")}</p>
    </div>
    <blockquote>
      <p>${t("«نحتاج نسخة من الشعار تناسب خلفية داكنة.»", "“We need a logo that works on dark backgrounds.”")}</p>
      <footer>${t("مهمة جديدة · إعداد نسخة فاتحة للشعار", "New task · Prepare a light logo variant")}</footer>
    </blockquote>
  </section>

  <section class="calendar night pair">
    <div>
      <p class="label">${t("توزيع العمل", "Scheduling")}</p>
      <h2>${t("نظرة على أسبوع الفريق", "A week at a glance")}</h2>
      <p>${t("هل يحتاج المصمم إلى يوم إضافي؟ راجع أثر التأخير على موعد التسليم.", "If the designer needs another day, see how the delay affects review and delivery.")}</p>
    </div>
    <div class="timeline">
      <div aria-hidden="true"><span>${t("أحد", "Sun")}</span><span>${t("اثنين", "Mon")}</span><span>${t("ثلاثاء", "Tue")}</span><span>${t("أربعاء", "Wed")}</span><span>${t("خميس", "Thu")}</span></div>
      <strong>${t("التصميم", "Design")}</strong>
      <strong>${t("المراجعة", "Review")}</strong>
      <strong>${t("التسليم", "Delivery")}</strong>
    </div>
  </section>

  <section class="review pair">
    <div>
      <p class="label">${t("تقارير المشروع", "Project reports")}</p>
      <h2>${t("ما الذي يؤخّر التسليم؟", "What’s holding up delivery?")}</h2>
    </div>
    <div>
      <details open><summary>${t("ما الذي لم يكتمل؟", "What’s still open?")}</summary><p>${t("قارن حالة المهام بموعد التسليم واعرض المتأخر منها على الفريق.", "Compare open tasks with the delivery date and bring overdue work to the team.")}</p></details>
      <details><summary>${t("من يحتاج إلى مساعدة؟", "Who needs support?")}</summary><p>${t("راجع المهام الموزعة على كل عضو قبل إسناد طلب جديد له.", "Review each person’s assigned work before adding another request.")}</p></details>
      <details><summary>${t("ماذا نرسل إلى العميل؟", "What can we share with the client?")}</summary><p>${t("لخّص ما اكتمل، وما ينتظر موافقته، وموعد إرسال النسخة التالية.", "Summarize completed work, approvals needed and when the next version will be ready.")}</p></details>
    </div>
  </section>

  <section class="handoff">
    <p class="label">${t("مراجعة التسليم", "Final check")}</p>
    <h2>${t("هل الملف جاهز للإرسال؟", "Ready to send the files?")}</h2>
    <ul>
      <li>${t("اعتماد التصميم النهائي", "Final design approved")}</li>
      <li>${t("إرفاق ملفات المصدر", "Source files attached")}</li>
      <li>${t("تأكيد موعد التسليم", "Delivery time confirmed")}</li>
    </ul>
    <div class="progress"><output hidden></output></div>
  </section>

  <section class="closing night">
    <p class="label">Taskedin</p>
    <h2>${t("اختم المشروع برسالة واضحة", "Send a clear handoff")}</h2>
    <p>${t("أرسل للعميل الملفات النهائية واحتفظ بنسخة من الرسالة مع المهمة.", "Share the final files with your client. Keep a copy of your message on the task.")}</p>
    <details class="action">
      <summary>${t("اعرض نموذج الرسالة", "View sample handoff")}</summary>
      <p>${t("أهلاً بكم، أرفقنا نسختي الشعار المعتمدتين. ستجدون الملفات الجاهزة للنشر في مجلد «الشعار» والملفات القابلة للتعديل في «المصدر». يسعدنا تلقّي ملاحظاتكم هنا.", "Hi team, both approved logos are attached. You’ll find the ready-to-use versions in the Logos folder and editable files in Source. Please leave any feedback on this task.")}</p>
    </details>
  </section>
</main>`;
}

const javascript = `(() => {
  const list = document.querySelector(".handoff");
  if (!list) return;
  const status = list.querySelector("output");
  const items = Array.from(list.querySelectorAll("li"));
  if (!status || !items.length) return;
  const ar = document.documentElement.lang === "ar";
  const actions = items.map(item => {
    const action = document.createElement("button");
    action.type = "button";
    action.textContent = item.textContent;
    action.setAttribute("aria-pressed", "false");
    action.addEventListener("click", () => {
      const checked = action.getAttribute("aria-pressed") === "true";
      action.setAttribute("aria-pressed", String(!checked));
      refresh();
    });
    item.replaceChildren(action);
    return action;
  });
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = ar ? "ابدأ من جديد" : "Start over";
  reset.addEventListener("click", () => {
    actions.forEach(action => action.setAttribute("aria-pressed", "false"));
    refresh();
    actions[0].focus();
  });
  status.after(reset);
  status.hidden = false;
  function refresh() {
    const count = actions.filter(action => action.getAttribute("aria-pressed") === "true").length;
    reset.disabled = count === 0;
    status.textContent = count === actions.length
      ? (ar ? "كل الملفات جاهزة للتسليم" : "All files ready for delivery")
      : (ar ? "اكتمل " + count + " من " + actions.length : count + " of " + actions.length + " ready");
  }
  refresh();
})();`;

export const productLanding = customCodeWriteSchema.parse({
  contentAr: { version: 1, frameTitle: "إدارة مشاريع العملاء في تاسكدين", html: landing("ar") },
  contentEn: { version: 1, frameTitle: "Client projects in Taskedin", html: landing("en") },
  config: { ...defaultCustomCodeConfig(), css, javascript }
});
