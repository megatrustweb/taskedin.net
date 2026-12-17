import type { Metadata } from "next";
import "react-easy-crop/react-easy-crop.css";
import "./globals.css";
import "./block-controls.css";
import "./admin-view-transitions.css";
import { AuthProvider } from "../lib/auth-context";
import { SnackbarProvider } from "../components/snackbar-provider";
import { AuthSessionFeedback } from "../components/auth/auth-session-feedback";
import { AdminColorSchemeProvider } from "../components/shell/admin-color-scheme-provider";
import { readAdminColorScheme } from "../components/shell/admin-color-scheme-server";
import { AdminI18nProvider } from "../i18n/admin-i18n-provider";
import { getAdminDirection } from "../i18n/admin-locale";
import { getAdminMetadata, readAdminLocale } from "../i18n/admin-locale-server";

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...getAdminMetadata(await readAdminLocale()),
    robots: { index: false, follow: false, nocache: true, noarchive: true, nosnippet: true },
    icons: {
      icon: "/brand/taskedin-favicon.png"
    }
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [locale, colorScheme] = await Promise.all([readAdminLocale(), readAdminColorScheme()]);
  return (
    <html data-admin-color-scheme={colorScheme} dir={getAdminDirection(locale)} lang={locale}>
      <body>
        <AdminColorSchemeProvider initialPreference={colorScheme}>
          <AdminI18nProvider initialLocale={locale}>
            <SnackbarProvider>
              <AuthProvider>
                <AuthSessionFeedback>{children}</AuthSessionFeedback>
              </AuthProvider>
            </SnackbarProvider>
          </AdminI18nProvider>
        </AdminColorSchemeProvider>
      </body>
    </html>
  );
}
