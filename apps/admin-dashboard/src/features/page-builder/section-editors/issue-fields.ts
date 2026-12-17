import type { AdminEditorIssue } from "../../editor-safety/editor-issues";

export function issueMessage(
  issues: readonly AdminEditorIssue[],
  path: string
): string | undefined {
  return issues.find((issue) => issue.fieldPath === path || issue.fieldPath?.startsWith(`${path}.`))
    ?.message;
}
