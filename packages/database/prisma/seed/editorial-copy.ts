/** Default copy for new local pages. Existing CMS pages own their translations. */
export const siteSummary = {
  ar: "نظّم مهام فريقك، وحدّد المسؤول عن كل مهمة، وتابع تقدّم المشاريع مع تاسكدين.",
  en: "Organize your team’s tasks, assign owners and track project progress with Taskedin."
} as const;

// An excerpt is plain text, even when it contains angle brackets or ampersands.
export function articleParagraph(excerpt: string): string {
  const text = excerpt.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return "<p>" + text + "</p>";
}
