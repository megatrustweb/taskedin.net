import { defaultHeaderButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import type { ShellHeaderAction } from "../../lib/public-shell-model";
import { CmsLink } from "../ui/cms-link";

export function SiteHeaderAction({ action }: Readonly<{ action: ShellHeaderAction }>) {
  const style = action.buttonStyle ?? defaultHeaderButtonStyle(action.emphasis);
  return action.kind === "external" ? (
    <CmsLink
      href={action.href}
      kind="external"
      buttonStyle={style}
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
      buttonStyle={style}
      prefetch={false}
      state="enabled"
      tracking={action.tracking}
      variant={action.emphasis}
    >
      {action.label}
    </CmsLink>
  );
}
