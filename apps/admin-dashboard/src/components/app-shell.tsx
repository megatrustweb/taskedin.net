"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties
} from "react";
import { PublishedSiteProvider, usePublishedSiteUrl } from "./shell/site-context";
import { useAuth } from "../lib/auth-context";
import { useAdminI18n } from "../i18n/admin-i18n-provider";
import type { AuthTransitionReason } from "../lib/auth-session";
import { dispatchEditorAuthNavigationBypass } from "../features/editor-safety/use-editor-navigation-guard";
import { StaffSessionLoader } from "./auth/staff-session-loader";
import { AdminHeader } from "./shell/admin-header";
import { AdminNavigationHistoryProvider } from "./shell/admin-navigation-history";
import { AdminRouteProgress } from "./shell/admin-route-progress";
import { AdminSidebar } from "./shell/admin-sidebar";
import { buildAdminThemeStyle, resolveAdminTheme } from "./shell/admin-theme";
import { useAdminBranding } from "./shell/use-admin-branding";
import { loadAdminShellData, type AdminShellData } from "./shell/shell-bootstrap";
import { buildAdminBreadcrumbs, resolveSidebarLocation } from "./shell/sidebar-navigation";
import {
  createShellState,
  readCollapsedPreference,
  shellReducer,
  writeCollapsedPreference
} from "./shell/shell-state";
import { useFocusTrap } from "./shell/use-focus-trap";
import { PageBreadcrumbProvider } from "./shell/page-breadcrumb-context";
import {
  BrandingProvider,
  BrandingSavedProvider,
  PageMediaContext
} from "./shell/branding-context";

const emptyShellData: AdminShellData = {
  branding: null,
  siteSettings: null,
  media: []
};

export function buildLoginRedirect(pathname: string, search: string, reason: AuthTransitionReason) {
  const next = search ? `${pathname}?${search}` : pathname;
  return `/login?${new URLSearchParams({ next, reason }).toString()}`;
}

export function ProtectedShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale, t } = useAdminI18n();
  const { api, staff, isLoading, logout, transition } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  const currentHref = searchString ? `${pathname}?${searchString}` : pathname;
  const location = useMemo(
    () => resolveSidebarLocation(pathname, new URLSearchParams(searchString)),
    [pathname, searchString]
  );
  const breadcrumbs = useMemo(() => buildAdminBreadcrumbs(location, t), [location, locale, t]);
  const activeGroupKey = location.activeGroup?.key ?? null;
  const [shellState, dispatch] = useReducer(shellReducer, createShellState(activeGroupKey, false));
  const [preferenceHydrated, setPreferenceHydrated] = useState(false);
  const [shellData, setShellData] = useState<AdminShellData>(emptyShellData);
  const siteUrl = usePublishedSiteUrl(shellData.siteSettings?.siteUrl);
  const siteRevision = useRef(0);
  const brandingRevision = useRef(0);
  const brandingSaved = useCallback((branding: NonNullable<AdminShellData["branding"]>) => {
    brandingRevision.current++;
    setShellData((previous) => ({ ...previous, branding }));
  }, []);
  const publishedSite = useMemo(
    () => ({
      siteUrl,
      saved: (siteSettings: NonNullable<AdminShellData["siteSettings"]>) => {
        siteRevision.current++;
        setShellData((previous) => ({ ...previous, siteSettings }));
      }
    }),
    [siteUrl]
  );
  const sidebarRef = useRef<HTMLElement>(null);
  const dismissLayers = useCallback(() => dispatch({ type: "dismiss_layers" }), []);

  useFocusTrap({
    active: shellState.isMobileOpen,
    containerRef: sidebarRef,
    onEscape: dismissLayers,
    lockBodyScroll: true
  });

  useEffect(() => {
    if (!isLoading && !staff) {
      dispatchEditorAuthNavigationBypass();
      router.replace(
        buildLoginRedirect(pathname, searchString, transition?.reason ?? "authentication-required")
      );
    }
  }, [isLoading, pathname, router, searchString, staff, transition?.reason]);

  useEffect(() => {
    const preference = readCollapsedPreference(window.localStorage);
    if (preference !== null) {
      dispatch({ type: "hydrate_collapsed", isCollapsed: preference });
    }
    setPreferenceHydrated(true);
  }, []);

  useEffect(() => {
    if (!preferenceHydrated) return;
    writeCollapsedPreference(window.localStorage, shellState.isCollapsed);
  }, [preferenceHydrated, shellState.isCollapsed]);

  useEffect(() => {
    dispatch({ type: "route_changed", activeGroupKey });
  }, [activeGroupKey, pathname, searchString]);

  useEffect(() => {
    if (!staff) return;
    let active = true;
    const revision = siteRevision.current;
    const previousBrandingRevision = brandingRevision.current;
    void loadAdminShellData(api, staff).then((data) => {
      if (active) {
        // A slow initial response must not overwrite an address saved in this session.
        const savedWhileLoading = revision !== siteRevision.current;
        const brandingSavedWhileLoading = previousBrandingRevision !== brandingRevision.current;
        setShellData((previous) => ({
          ...data,
          siteSettings: savedWhileLoading ? previous.siteSettings : data.siteSettings,
          branding: brandingSavedWhileLoading ? previous.branding : data.branding
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [api, staff]);

  useEffect(() => {
    if (!shellState.isStaffMenuOpen && !shellState.flyoutGroupKey) return;

    function handlePointerDown(event: PointerEvent) {
      if (!(event.target instanceof Element)) return;
      if (
        event.target.closest(
          "[data-sidebar-flyout], [data-sidebar-trigger], [data-staff-menu], [data-staff-trigger]"
        )
      ) {
        return;
      }
      dismissLayers();
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") dismissLayers();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [dismissLayers, shellState.flyoutGroupKey, shellState.isStaffMenuOpen]);

  useAdminBranding(staff ? shellData.branding : null);
  if (isLoading || !staff) {
    return <StaffSessionLoader />;
  }

  const theme = resolveAdminTheme(
    shellData.branding,
    shellData.siteSettings,
    shellData.media,
    locale
  );

  return (
    <div
      className={`app-shell${shellState.isCollapsed ? " sidebar-collapsed" : ""}`}
      data-collapse-hydrated={preferenceHydrated ? "true" : "false"}
      style={buildAdminThemeStyle(theme) as CSSProperties}
    >
      <AdminSidebar
        activeEntryHref={location.activeEntry?.href ?? null}
        activeGroupKey={activeGroupKey}
        brandName={theme.brandName}
        flyoutGroupKey={shellState.flyoutGroupKey}
        isCollapsed={shellState.isCollapsed}
        isMobileOpen={shellState.isMobileOpen}
        logoUrl={theme.logoUrl}
        onCloseMobile={() => dispatch({ type: "close_mobile" })}
        onDismissLayers={dismissLayers}
        onToggleCollapsed={() => dispatch({ type: "toggle_collapsed" })}
        onToggleGroup={(groupKey) => dispatch({ type: "toggle_group", groupKey })}
        openGroupKey={shellState.openGroupKey}
        sidebarRef={sidebarRef}
        staff={staff}
      />
      <main className="main">
        <AdminHeader
          isStaffMenuOpen={shellState.isStaffMenuOpen}
          onOpenMobile={() => dispatch({ type: "toggle_mobile" })}
          onSignOut={() => {
            void logout().catch(() => undefined);
          }}
          onToggleStaffMenu={() => dispatch({ type: "toggle_staff_menu" })}
          siteUrl={siteUrl || null}
          staff={staff}
        />
        <AdminRouteProgress currentHref={currentHref}>
          <PageBreadcrumbProvider breadcrumbs={breadcrumbs}>
            <AdminNavigationHistoryProvider currentHref={currentHref}>
              <BrandingProvider value={shellData.branding}>
                <PageMediaContext.Provider value={shellData.media}>
                  <BrandingSavedProvider value={brandingSaved}>
                    <PublishedSiteProvider value={publishedSite}>{children}</PublishedSiteProvider>
                  </BrandingSavedProvider>
                </PageMediaContext.Provider>
              </BrandingProvider>
            </AdminNavigationHistoryProvider>
          </PageBreadcrumbProvider>
        </AdminRouteProgress>
      </main>
    </div>
  );
}
