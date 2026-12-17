import {
  customCodeWriteSchema,
  defaultCustomCodeConfig
} from "../../../../shared-types-validation/src/custom-code.ts";

// Source stays in the Block snapshot. Nothing is injected into the parent page.
const english = `<section class="sprint" aria-labelledby="sprint-title">
  <header>
    <p class="eyebrow">Taskedin · Weekly planning</p>
    <h2 id="sprint-title">Turn meeting notes into a delivery plan</h2>
    <p>Try this checklist for a new product launch. Open each step to see how to organize the work in Taskedin.</p>
    <div hidden data-progress>
      <span role="status" data-count></span>
      <progress aria-label="Steps completed" value="0" max="3"></progress>
      <button type="button" data-reset>Reset checklist</button>
      <small>Progress in this example stays on this page.</small>
    </div>
  </header>
  <div class="steps">
    <details open>
      <summary>Capture the decision</summary>
      <p>Add the agreed launch date to the meeting notes. Link the design brief so the whole team works from the same version.</p>
      <button hidden type="button" aria-pressed="false">Mark decision as recorded</button>
    </details>
    <details>
      <summary>Give each task an owner</summary>
      <p>Create separate tasks for writing the announcement, preparing visuals and reviewing the final page. Assign each task to one person and set a due date.</p>
      <button hidden type="button" aria-pressed="false">Mark assignments as ready</button>
    </details>
    <details>
      <summary>Review progress together</summary>
      <p>Check the project board before launch. Add a comment to any blocked task with the decision needed and a date for the next update.</p>
      <button hidden type="button" aria-pressed="false">Mark review as complete</button>
    </details>
  </div>
</section>`;

const arabic = `<section class="sprint" aria-labelledby="sprint-title">
  <header>
    <p class="eyebrow">تاسكدين · التخطيط الأسبوعي</p>
    <h2 id="sprint-title">حوّل محضر الاجتماع إلى خطة تنفيذ</h2>
    <p>جرّب هذه القائمة عند إطلاق منتج جديد. افتح كل خطوة لتتعرف على طريقة تنظيم العمل في تاسكدين.</p>
    <div hidden data-progress>
      <span role="status" data-count></span>
      <progress aria-label="الخطوات المكتملة" value="0" max="3"></progress>
      <button type="button" data-reset>إعادة ضبط القائمة</button>
      <small>يبقى تقدمك في هذا المثال داخل الصفحة فقط.</small>
    </div>
  </header>
  <div class="steps">
    <details open>
      <summary>دوّن القرار</summary>
      <p>سجّل موعد الإطلاق المتفق عليه في محضر الاجتماع. أرفق موجز التصميم حتى يرجع كل أفراد الفريق إلى النسخة نفسها.</p>
      <button hidden type="button" aria-pressed="false">تم تسجيل القرار</button>
    </details>
    <details>
      <summary>حدّد مسؤولًا لكل مهمة</summary>
      <p>أنشئ مهام منفصلة لكتابة الإعلان وتجهيز الصور ومراجعة الصفحة. أسند كل مهمة إلى شخص واحد وحدّد موعد تسليمها.</p>
      <button hidden type="button" aria-pressed="false">تم توزيع المهام</button>
    </details>
    <details>
      <summary>راجع التقدم مع الفريق</summary>
      <p>راجع لوحة المشروع قبل الإطلاق. أضف تعليقًا إلى كل مهمة متوقفة يوضح القرار المطلوب وموعد المتابعة التالي.</p>
      <button hidden type="button" aria-pressed="false">اكتملت المراجعة</button>
    </details>
  </div>
</section>`;

const css = `.sprint {
  --brand: var(--color-primary, #71509c);
  --accent: var(--color-secondary, #6ebbb9);
  --paper: var(--color-surface, #fff);
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 5fr);
  gap: clamp(24px, 5vw, 72px);
  align-items: start;
  padding: clamp(22px, 5vw, 72px);
  margin: clamp(10px, 2vw, 26px);
  border-radius: 28px;
  background: linear-gradient(120deg, color-mix(in srgb, var(--brand) 8%, var(--paper)), color-mix(in srgb, var(--accent) 10%, var(--paper)));
  color: var(--color-text-primary, #25212a);
  font-size: 16px;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.sprint [hidden] { display: none; }
h2 {
  font: 750 clamp(26px, 3.2vw, 38px)/1.24 var(--font-heading, system-ui, sans-serif);
  margin-block: 8px 16px;
  text-wrap: balance;
}
:lang(ar) h2 { line-height: 1.5; }
p { margin: 0; }
.eyebrow { color: var(--brand); font-weight: 700; }
.steps { display: grid; gap: 12px; counter-reset: step; }
details {
  background: var(--paper);
  border-radius: 18px;
  padding: 0 20px;
  box-shadow: 0 6px 22px color-mix(in srgb, var(--brand) 7%, transparent);
  counter-increment: step;
}
summary {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-block: 18px;
  cursor: pointer;
  font-weight: 700;
  list-style: none;
}
summary::-webkit-details-marker { display: none; }
summary::before {
  content: counter(step, decimal-leading-zero);
  flex: none;
  white-space: nowrap;
  color: var(--brand);
}
summary::after { content: "+"; margin-inline-start: auto; color: var(--brand); }
details[open] summary::after { content: "−"; }
details[data-done] summary::before { content: "✓"; }
details p { padding-block-end: 18px; }
button {
  min-height: 44px;
  border: 1px solid var(--brand);
  border-radius: 12px;
  padding: 8px 16px;
  margin-block-end: 16px;
  color: var(--brand);
  background: var(--paper);
  font: inherit;
  cursor: pointer;
}
button[aria-pressed="true"] { color: var(--paper); background: var(--brand); }
button:disabled { opacity: .65; cursor: default; }
button:focus-visible, summary:focus-visible {
  outline: 3px solid var(--brand);
  outline-offset: 3px;
}
[data-progress] { margin-block-start: 24px; }
[data-count] { font-weight: 700; }
progress {
  accent-color: var(--brand);
  display: block;
  width: 100%;
  height: 14px;
  margin-block: 6px 16px;
}
small { display: block; }
@media (max-width: 740px) {
  .sprint { grid-template-columns: minmax(0, 1fr); }
  details { padding-inline: 14px; }
}`;

const javascript = `(() => {
  const board = document.querySelector(".sprint");
  if (!board) return;

  const meter = board.querySelector("progress");
  const heading = board.querySelector("[data-count]");
  const reset = board.querySelector("[data-reset]");
  const panel = board.querySelector("[data-progress]");
  const actions = Array.from(board.querySelectorAll("details button"));
  if (!meter || !heading || !reset || !panel || !actions.length) return;

  const locale = document.documentElement.lang;
  const number = new Intl.NumberFormat(locale);
  const isDone = button => button.getAttribute("aria-pressed") === "true";

  function refresh() {
    const completed = actions.filter(isDone).length;
    const count = number.format(completed);
    const total = number.format(actions.length);
    meter.max = actions.length;
    meter.value = completed;
    heading.textContent = locale === "ar"
      ? "الخطوات المكتملة " + count + " من " + total
      : count + " of " + total + " steps complete";
    reset.disabled = completed === 0;
  }

  function update(button, done) {
    button.setAttribute("aria-pressed", String(done));
    button.closest("details").toggleAttribute("data-done", done);
  }

  for (const button of actions) {
    button.hidden = false;
    button.addEventListener("click", () => {
      update(button, !isDone(button));
      refresh();
    });
  }

  reset.addEventListener("click", () => {
    actions.forEach(button => update(button, false));
    actions[0].closest("details").querySelector("summary").focus();
    refresh();
  });

  panel.hidden = false;
  refresh();
})();`;

export const launchChecklist = customCodeWriteSchema.parse({
  contentAr: { version: 1, frameTitle: "قائمة التخطيط لإطلاق منتج في تاسكدين", html: arabic },
  contentEn: { version: 1, frameTitle: "Plan a product launch with Taskedin", html: english },
  config: { ...defaultCustomCodeConfig(), css, javascript }
});
