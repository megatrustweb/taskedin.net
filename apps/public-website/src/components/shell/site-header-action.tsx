import type { ShellHeaderAction } from "../../lib/public-shell-model";
import { CmsLink } from "../ui/cms-link";

export function SiteHeaderAction({ action }: Readonly<{ action: ShellHeaderAction }>) {
  return action.kind === "external" ? (
    <CmsLink
      href={action.href}
      kind="external"
      newTab={action.openInNewTab}
      state="enabled"
      tracking={action.tracking}
      variant={action.emphasis}
    >
      {action.label}
    </CmsLink>
  ) : (
    <CmsLink
      href={action.href}
      kind="internal"
      prefetch={false}
      state="enabled"
      tracking={action.tracking}
      variant={action.emphasis}
    >
      {action.label}
    </CmsLink>
  );
}
