import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { memo, useRef } from "react";

import type { ShellLink, ShellNavigationItem } from "../../lib/public-shell-model";
import { useMagneticPhone } from "../interaction/use-magnetic-phone";
import { CmsLink } from "../ui/cms-link";
import { CmsMedia } from "../ui/cms-media";
import { FeatureIcon } from "../ui/feature-icon";
import { groupActivationRenderedOpen } from "./site-navigation-state";

type NavigationLink = ShellLink &
  Pick<ShellNavigationItem, "current" | "iconMedia" | "featureIconKey">;

function MegaMenuPhone({
  active,
  media
}: Readonly<{ active: boolean; media: NonNullable<ShellNavigationItem["featuredMedia"]> }>) {
  const ref = useRef<HTMLDivElement>(null);
  useMagneticPhone(ref, ".shell-submenu--megaMenu", active);
  return (
    <div className="shell-mega-featured-media" ref={ref}>
      <CmsMedia media={media} sizes="116px" />
    </div>
  );
}

function NavigationCmsLink({
  link,
  trailingContent
}: Readonly<{ link: NavigationLink; trailingContent?: ReactNode }>) {
  const content = (
    <>
      {link.iconMedia || link.featureIconKey ? (
        <span aria-hidden="true" className="shell-navigation-icon">
          {link.iconMedia ? (
            <CmsMedia media={link.iconMedia} sizes="24px" />
          ) : link.featureIconKey ? (
            <FeatureIcon iconKey={link.featureIconKey} size={18} strokeWidth={1.8} />
          ) : null}
        </span>
      ) : null}
      <span className="shell-nav-label" title={link.featureIconKey ? link.label : undefined}>
        {link.label}
      </span>
      {trailingContent}
    </>
  );

  return link.kind === "external" ? (
    <CmsLink
      ariaCurrent={link.current ? "page" : undefined}
      href={link.href}
      kind="external"
      newTab={link.openInNewTab}
      state="enabled"
      tracking={link.tracking}
      variant="text"
    >
      {content}
    </CmsLink>
  ) : (
    <CmsLink
      ariaCurrent={link.current ? "page" : undefined}
      href={link.href}
      kind="internal"
      prefetch={false}
      state="enabled"
      tracking={link.tracking}
      variant="text"
    >
      {content}
    </CmsLink>
  );
}

function GroupIndicator() {
  return (
    <span aria-hidden="true" className="shell-group-indicator">
      <svg viewBox="0 0 16 16">
        <path d="m3.5 6 4.5 4 4.5-4" />
      </svg>
    </span>
  );
}

function itemLink(item: ShellNavigationItem, label = item.label): NavigationLink | null {
  if (!item.href || !item.kind) return null;
  return {
    ...(item.externalLinkKey ? { externalLinkKey: item.externalLinkKey } : {}),
    href: item.href,
    id: item.id,
    ...(item.featureIconKey ? { featureIconKey: item.featureIconKey } : {}),
    iconMedia: item.iconMedia,
    current: item.linkCurrent,
    kind: item.kind,
    label,
    openInNewTab: item.openInNewTab,
    ...(item.tracking ? { tracking: item.tracking } : {})
  };
}

const commonClass = "shell-nav-item shell-mobile-nav-item";

// Drawer and group state only affect branches. Keep media and links in
// unchanged leaves intact when the navigation enhances or another group opens.
const NavigationLeaf = memo(function NavigationLeaf({
  item
}: Readonly<{ item: ShellNavigationItem }>) {
  const link = itemLink(item);
  return link ? (
    <li className={commonClass} data-current={item.current ? "true" : "false"}>
      <NavigationCmsLink link={link} />
    </li>
  ) : null;
});

export type NavigationBranchProps = {
  parentVisible?: boolean;
  desktop: boolean;
  enhanced: boolean;
  finePointer: boolean;
  item: ShellNavigationItem;
  onCloseBranch: (item: ShellNavigationItem) => void;
  onOpen: (id: string, trigger: HTMLElement) => void;
  onToggle: (item: ShellNavigationItem, trigger: HTMLButtonElement, renderedOpen: boolean) => void;
  openIds: ReadonlySet<string>;
};

export function NavigationBranch({
  parentVisible = true,
  desktop,
  enhanced,
  finePointer,
  item,
  onCloseBranch,
  onOpen,
  onToggle,
  openIds
}: Readonly<NavigationBranchProps>) {
  const pointerOpenSnapshotRef = useRef<boolean | null>(null);
  if (item.children.length === 0) return <NavigationLeaf item={item} />;
  const directLink = itemLink(item);

  const open = openIds.has(item.id);
  // Closed menus can intersect the viewport while visually hidden.
  const childrenVisible = parentVisible && enhanced && open;
  const panelId = `navigation-submenu-${item.id}`;
  const overviewLink = directLink
    ? { ...directLink, id: `${item.id}-overview`, label: item.overviewLabel }
    : null;
  const disclosure = (includeLabel: boolean) => (
    <button
      aria-controls={panelId}
      aria-expanded={enhanced ? open : true}
      aria-label={item.toggleLabel}
      className="shell-group-trigger shell-mobile-group-trigger"
      onClick={(event) => {
        const renderedOpen = desktop
          ? groupActivationRenderedOpen(pointerOpenSnapshotRef.current, open)
          : open;
        pointerOpenSnapshotRef.current = null;
        onToggle(item, event.currentTarget, renderedOpen);
      }}
      onContextMenu={() => {
        pointerOpenSnapshotRef.current = null;
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") pointerOpenSnapshotRef.current = null;
      }}
      onPointerCancel={() => {
        pointerOpenSnapshotRef.current = null;
      }}
      onPointerDown={() => {
        if (desktop) pointerOpenSnapshotRef.current = open;
      }}
      type="button"
    >
      {includeLabel && item.iconMedia ? (
        <span aria-hidden="true" className="shell-navigation-icon">
          <CmsMedia media={item.iconMedia} sizes="24px" />
        </span>
      ) : null}
      {includeLabel ? <span className="shell-nav-label">{item.label}</span> : null}
      {!directLink ? <GroupIndicator /> : null}
      <span aria-hidden="true" className="shell-mobile-group-indicator">
        {open ? "−" : "+"}
      </span>
    </button>
  );
  const closeWhenFocusLeaves = (event: React.FocusEvent<HTMLLIElement>) => {
    const next = event.relatedTarget;
    if (desktop && (!(next instanceof Node) || !event.currentTarget.contains(next))) {
      onCloseBranch(item);
    }
  };
  const closeWhenPointerLeaves = (event: ReactPointerEvent<HTMLLIElement>) => {
    if (!desktop || !finePointer || event.currentTarget.querySelector(":focus-visible")) return;
    onCloseBranch(item);
  };

  return (
    <li
      className={`${commonClass} shell-nav-item--group shell-mobile-nav-item--group`}
      data-current={item.current ? "true" : "false"}
      data-open={!enhanced || open ? "true" : "false"}
      onBlurCapture={closeWhenFocusLeaves}
      onFocusCapture={(event) => {
        if (!desktop) return;
        const trigger = event.currentTarget.querySelector<HTMLElement>(
          ":scope > .shell-navigation-group-heading > .cms-link, :scope > .shell-navigation-group-heading > .shell-group-trigger"
        );
        if (trigger) onOpen(item.id, trigger);
      }}
      onPointerEnter={(event) => {
        if (!desktop || !finePointer) return;
        // Removing the route loader can generate a new enter under a stationary cursor.
        if (
          event.relatedTarget instanceof Element &&
          event.relatedTarget.closest("[data-public-page-loader]")
        )
          return;
        const trigger = event.currentTarget.querySelector<HTMLElement>(
          ":scope > .shell-navigation-group-heading > .cms-link, :scope > .shell-navigation-group-heading > .shell-group-trigger"
        );
        if (trigger) onOpen(item.id, trigger);
      }}
      onPointerLeave={closeWhenPointerLeaves}
    >
      <div
        className={`shell-navigation-group-heading shell-mobile-group-heading${
          directLink ? " shell-navigation-group-heading--linked" : ""
        }`}
      >
        {directLink ? (
          <NavigationCmsLink link={directLink} trailingContent={<GroupIndicator />} />
        ) : null}
        {disclosure(!directLink)}
      </div>
      <div
        aria-hidden={enhanced ? !open : false}
        className={`shell-submenu shell-submenu--${item.presentation}`}
        data-columns={item.columns}
        hidden={!desktop && enhanced && !open}
        id={panelId}
      >
        {item.presentation === "megaMenu" ? (
          <div className="shell-mega-featured">
            {item.featuredMedia ? (
              <MegaMenuPhone active={desktop && childrenVisible} media={item.featuredMedia} />
            ) : null}
            {item.badge ? <span className="shell-mega-badge">{item.badge}</span> : null}
            {overviewLink ? <NavigationCmsLink link={overviewLink} /> : null}
          </div>
        ) : null}
        <ul
          className={`shell-navigation-submenu-list shell-mobile-submenu ${
            item.presentation === "megaMenu" ? "shell-mega-grid" : "shell-submenu-list"
          }`}
        >
          {item.presentation === "megaMenu" && overviewLink ? (
            <li className={`${commonClass} shell-nav-item--overview`}>
              <NavigationCmsLink link={overviewLink} />
            </li>
          ) : null}
          {item.presentation !== "megaMenu" && overviewLink ? (
            <li className={`${commonClass} shell-nav-item--overview`}>
              <NavigationCmsLink link={overviewLink} />
            </li>
          ) : null}
          {item.children.map((child) => (
            <NavigationBranch
              desktop={desktop}
              enhanced={enhanced}
              finePointer={finePointer}
              item={child}
              key={child.id}
              onCloseBranch={onCloseBranch}
              onOpen={onOpen}
              onToggle={onToggle}
              openIds={openIds}
              parentVisible={childrenVisible}
            />
          ))}
        </ul>
      </div>
    </li>
  );
}
