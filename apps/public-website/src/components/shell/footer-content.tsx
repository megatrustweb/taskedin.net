import type { ShellFooterGroup, ShellLink } from "../../lib/public-shell-model";
import { CmsLink } from "../ui/cms-link";

function FooterLink({ link }: Readonly<{ link: ShellLink }>) {
  return (
    <CmsLink
      href={link.href}
      kind={link.kind}
      prefetch={false}
      newTab={link.kind === "external" ? link.openInNewTab : undefined}
      state="enabled"
      tracking={link.tracking}
      variant="text"
    >
      {link.label}
    </CmsLink>
  );
}

export function FooterContent({
  group,
  showTitle = true
}: Readonly<{ group: ShellFooterGroup; showTitle?: boolean }>) {
  return (
    <section className="shell-footer-group">
      {showTitle && group.title ? <h2>{group.title}</h2> : null}
      {group.text ? <p>{group.text}</p> : null}
      {group.html ? (
        <div className="shell-footer-rich-text" dangerouslySetInnerHTML={{ __html: group.html }} />
      ) : null}
      {group.items.length ? (
        <ul>
          {group.items.map((item, index) => (
            <li key={`${group.id}-text-${index}`}>{item}</li>
          ))}
        </ul>
      ) : null}
      {group.links.length ? (
        <ul>
          {group.links.map((link) => (
            <li key={link.id}>
              <FooterLink link={link} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
