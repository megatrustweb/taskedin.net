"use client";

import Link from "next/link";
import { getStaffInitials, resolveStaffDisplayName } from "@taskedin/shared-types-validation";
import { ChevronDown, ExternalLink, Globe2, LogOut, Menu, UserRound } from "lucide-react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AuthenticatedStaff } from "../../lib/types";
import { GlobalTooltip } from "../global-tooltip";
import { AdminColorSchemeMenu, type AdminColorSchemeMenuMessages } from "./admin-color-scheme-menu";
import { AdminLanguageSwitch } from "./admin-language-switch";

export interface AdminHeaderProps {
  isStaffMenuOpen: boolean;
  onOpenMobile: () => void;
  onSignOut: () => void;
  onToggleStaffMenu: () => void;
  siteUrl: string | null;
  staff: AuthenticatedStaff;
}

export function AdminHeader({
  isStaffMenuOpen,
  onOpenMobile,
  onSignOut,
  onToggleStaffMenu,
  siteUrl,
  staff
}: Readonly<AdminHeaderProps>) {
  const { locale, t } = useAdminI18n();
  const displayName = resolveStaffDisplayName(staff);
  const primaryRole = staff.roles[0];
  const roleLabel =
    (locale === "ar" ? primaryRole?.nameAr : primaryRole?.nameEn) ??
    primaryRole?.key ??
    t("shell.header.staffMember");
  const colorSchemeMessages: AdminColorSchemeMenuMessages = {
    menuLabel: t("shell.theme.menuLabel"),
    optionLabels: {
      light: t("shell.theme.light"),
      dark: t("shell.theme.dark"),
      system: t("shell.theme.system")
    },
    triggerLabel: (modeLabel) => t("shell.theme.trigger", { mode: modeLabel })
  };

  return (
    <header className="admin-header">
      <div className="admin-header-leading">
        <button
          aria-label={t("shell.header.openNavigation")}
          className="admin-mobile-menu-button"
          onClick={onOpenMobile}
          type="button"
        >
          <Menu aria-hidden="true" size={21} />
        </button>

        {siteUrl ? (
          <GlobalTooltip content={t("shell.header.openPublicWebsite")}>
            <a
              aria-label={t("shell.header.openPublicWebsite")}
              className="admin-view-site-link"
              href={siteUrl}
              rel="noreferrer"
              target="_blank"
            >
              <span aria-hidden="true" className="admin-view-site-icon">
                <Globe2 size={17} />
              </span>
              <span className="admin-view-site-copy">
                <strong>{t("shell.header.visitSite")}</strong>
                <small>{t("shell.header.publicWebsite")}</small>
              </span>
              <ExternalLink aria-hidden="true" className="admin-view-site-external" size={13} />
            </a>
          </GlobalTooltip>
        ) : null}
      </div>

      <div className="admin-header-actions">
        <AdminLanguageSwitch />
        <AdminColorSchemeMenu messages={colorSchemeMessages} />
        <div className="admin-staff-menu-wrap">
          <button
            aria-controls="staff-menu"
            aria-expanded={isStaffMenuOpen}
            aria-haspopup="menu"
            aria-label={t("shell.header.openStaffMenu")}
            className="admin-staff-trigger"
            data-staff-trigger=""
            onClick={onToggleStaffMenu}
            type="button"
          >
            <span aria-hidden="true" className="admin-staff-avatar">
              {getStaffInitials(staff)}
            </span>
            <span className="admin-staff-copy">
              <strong>{displayName}</strong>
              <span>{roleLabel}</span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`admin-staff-chevron${isStaffMenuOpen ? " open" : ""}`}
              size={15}
            />
          </button>

          {isStaffMenuOpen ? (
            <div className="admin-staff-menu" data-staff-menu="" id="staff-menu" role="menu">
              <div className="admin-staff-menu-identity">
                <strong>{displayName}</strong>
                <span dir="ltr">{staff.email}</span>
              </div>
              <Link className="admin-staff-menu-item" href="/profile" role="menuitem">
                <UserRound aria-hidden="true" size={17} />
                {t("shell.header.profile")}
              </Link>
              <button
                className="admin-staff-menu-item danger"
                onClick={onSignOut}
                role="menuitem"
                type="button"
              >
                <LogOut aria-hidden="true" size={17} />
                {t("shell.header.signOut")}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
