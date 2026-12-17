import { BadRequestException } from "@nestjs/common";

export const events = [
  "RESET",
  "INVITE",
  "PASSWORD_CHANGED",
  "CONTACT",
  "QUOTE",
  "POPUP",
  "INTEGRATION",
  "SECURITY"
] as const;
export type MailEvent = (typeof events)[number];
export type NotificationEvent = Exclude<MailEvent, "RESET" | "INVITE" | "PASSWORD_CHANGED">;
export function eventPermission(event: MailEvent) {
  if (event === "POPUP") return "popup_leads.read";
  if (event === "QUOTE") return "quotes.read";
  if (event === "SECURITY") return "system.read";
  return event === "INTEGRATION" ? "odoo.read" : "forms.read";
}
const copy: Record<MailEvent, readonly [string, string, string, string]> = {
  RESET: [
    "تعيين كلمة مرور جديدة",
    "Reset your Taskedin password",
    "يمكنك تغيير كلمة المرور من هذا الرابط خلال {{minutes}} دقيقة.\n{{link}}\nإذا لم تطلب ذلك، تجاهل هذه الرسالة.",
    "Follow this link within {{minutes}} minutes to choose a new password.\n{{link}}\nIf you did not request a reset, ignore this message."
  ],
  INVITE: [
    "دعوة لفريق تاسكدين",
    "Join the Taskedin team",
    "أنشئ كلمة مرور حساب الإدارة خلال {{minutes}} دقيقة.\n{{link}}",
    "Set up your staff account within {{minutes}} minutes.\n{{link}}"
  ],
  PASSWORD_CHANGED: [
    "تغيير كلمة مرور حسابك",
    "Your password changed",
    "تغيرت كلمة مرور حسابك في لوحة تاسكدين. إذا لم تقم بهذا التغيير، تواصل فورًا مع مسؤول الفريق وراجع حماية حسابك.\n{{link}}",
    "Your Taskedin dashboard password changed. If this was unexpected, contact your administrator immediately and review your account security.\n{{link}}"
  ],
  SECURITY: [
    "تغيير سياسة تسجيل الدخول",
    "Sign-in policy changed",
    "تم تحديث إعدادات تسجيل الدخول إلى لوحة تاسكدين. راجع الإعدادات للتأكد من التغييرات.\n{{link}}",
    "The dashboard sign-in policy changed. Check the new settings to confirm the change was intended.\n{{link}}"
  ],
  CONTACT: [
    "طلب تواصل جديد",
    "New contact request",
    "وصل طلب جديد. راجع تفاصيله في لوحة الإدارة.\n{{link}}",
    "A contact request is ready for review.\n{{link}}"
  ],
  QUOTE: [
    "طلب عرض سعر جديد",
    "New quote request",
    "راجع الباقة المطلوبة وتفاصيل الطلب في لوحة الإدارة.\n{{link}}",
    "Review the requested plan and quote details in the dashboard.\n{{link}}"
  ],
  POPUP: [
    "رسالة جديدة من نافذة منبثقة",
    "New popup lead",
    "وصلت رسالة جديدة من إحدى حملات الموقع.\n{{link}}",
    "A visitor responded to a campaign.\n{{link}}"
  ],
  INTEGRATION: [
    "تعذر وضع طلب في قائمة المزامنة",
    "A request could not be queued",
    "راجع سجل المزامنة في لوحة الإدارة.\n{{link}}",
    "Review the integration log for a request that could not be queued.\n{{link}}"
  ]
};
const timeLimited = (event: string) => event === "RESET" || event === "INVITE";
export const accountEvent = (event: string) => timeLimited(event) || event === "PASSWORD_CHANGED";
export function defaults(event: MailEvent) {
  const [subjectAr, subjectEn, bodyAr, bodyEn] = copy[event];
  return {
    event,
    subjectAr,
    subjectEn,
    bodyAr,
    bodyEn,
    enabled: accountEvent(event),
    recipients: [] as string[],
    language: "en",
    version: 0
  };
}
type Copy = Pick<ReturnType<typeof defaults>, "bodyAr" | "bodyEn" | "subjectAr" | "subjectEn">;
export function validateCopy(event: MailEvent, input: Copy) {
  for (const locale of ["Ar", "En"] as const) {
    const subject = input[("subject" + locale) as "subjectAr" | "subjectEn"];
    const body = input[("body" + locale) as "bodyAr" | "bodyEn"];
    const plain = body.replaceAll("{{link}}", "").replaceAll("{{minutes}}", "");
    if (
      !subject.trim() ||
      !body.trim() ||
      /[\p{Cc}{}]/u.test(subject) ||
      /[<>{}\p{Cc}]|\b(?:https?:|www\.)/iu.test(plain.replace(/[\n\r\t]/g, "") + subject) ||
      (body.match(/\{\{link\}\}/g)?.length ?? 0) !== 1 ||
      (body.match(/\{\{minutes\}\}/g)?.length ?? 0) !== (timeLimited(event) ? 1 : 0)
    )
      throw new BadRequestException("Check template variables and plain text.");
  }
}
export function renderMessage(template: Copy, language: string, link: string, minutes = 0) {
  const subject = language === "ar" ? template.subjectAr : template.subjectEn;
  const body = language === "ar" ? template.bodyAr : template.bodyEn;
  return {
    subject,
    text: body.replaceAll("{{link}}", () => link).replaceAll("{{minutes}}", String(minutes))
  };
}
