import type { AdminEditorIssue } from "../../editor-safety/editor-issues";
import type { EditorTargetRegistry } from "../../editor-safety/editor-target-registry";

export async function activateTemplateIssue(
  issue: AdminEditorIssue,
  registry: EditorTargetRegistry
) {
  if (issue.fieldId && (await registry.activate(issue.fieldId, issue.language))) return;
  await new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });
  const target = issue.fieldId ? document.getElementById(issue.fieldId) : null;
  if (!target) return;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  target.focus({ preventScroll: true });
  target.setAttribute("data-editor-error-highlight", "true");
  if (!reducedMotion) {
    window.setTimeout(() => target.removeAttribute("data-editor-error-highlight"), 1_800);
  }
}
