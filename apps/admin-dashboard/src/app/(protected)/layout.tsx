import { Suspense } from "react";
import { headers } from "next/headers";
import { resolveDocumentFrameOrigins } from "@taskedin/shared-types-validation";
import { AdminRouteAccess } from "../../components/auth/admin-route-access";
import { ProtectedShell } from "../../components/app-shell";
import { StaffSessionLoader } from "../../components/auth/staff-session-loader";
import { adminFramePolicy } from "../../lib/admin-frame-policy";
import { PreviewOriginProvider } from "../../features/page-builder/composition-editor/preview-origin";

export default async function ProtectedLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const { publicOrigin } = resolveDocumentFrameOrigins(
    adminFramePolicy((await headers()).get("host"))
  );
  return (
    <Suspense fallback={<StaffSessionLoader />}>
      <PreviewOriginProvider origin={publicOrigin}>
        <ProtectedShell>
          <AdminRouteAccess>{children}</AdminRouteAccess>
        </ProtectedShell>
      </PreviewOriginProvider>
    </Suspense>
  );
}
