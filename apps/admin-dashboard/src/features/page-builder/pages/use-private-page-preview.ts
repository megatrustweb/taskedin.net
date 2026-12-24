"use client";

import { serializeRows, type WorkingCopy } from "../editorial-draft";
import { useRef, useState, type RefObject } from "react";
import { publicationError, type BlogPostForm } from "../../../components/admin/blog-post-form";
import type { PageFormValue } from "../../../components/pages/page-form";
import { useSnackbar } from "../../../components/snackbar-provider";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import type { CmsPage } from "../../../lib/types";
import { useTrustedPreviewOrigin } from "../composition-editor/preview-origin";
import type { CompositionDraftHandle } from "../composition-editor/types";
import { isCompositionConflict } from "./page-editor-adapter";
import { privatePreviewHref, privatePreviewInput } from "./private-preview";

export function usePrivatePagePreview(
  page: CmsPage | null,
  drafts: RefObject<CompositionDraftHandle | null>,
  copy: WorkingCopy
) {
  const { api } = useAuth();
  const { notify } = useSnackbar();
  const { t } = useOptionalAdminI18n();
  const origin = useTrustedPreviewOrigin();
  const metadataRef = useRef<PageFormValue>(null);
  const blogRef = useRef<BlogPostForm>(null);
  const [busy, setBusy] = useState(false);

  async function open() {
    if (!page || busy || !metadataRef.current || !drafts.current) return;
    const dateError = publicationError(blogRef.current);
    if (dateError) {
      notify({ title: t(dateError), tone: "error" });
      return;
    }
    // Open synchronously during the user gesture and sever the opener before navigating.
    const tab = window.open("about:blank", "_blank");
    if (!tab) {
      notify({ title: t("pageBuilder.page.preview.blocked"), tone: "error" });
      return;
    }
    tab.opener = null;
    setBusy(true);
    try {
      if (!origin) throw new Error("Missing trusted preview origin");
      const input = privatePreviewInput(
        metadataRef.current,
        page.version ?? 1,
        drafts.current,
        blogRef.current
      );
      const rows = serializeRows(drafts.current, copy);
      const result = await api.post<{ token: string }>(
        `/cms/pages/${page.id}/private-preview`,
        rows ? { ...input, drafts: [], rows } : input
      );
      if (!tab.closed)
        tab.location.replace(privatePreviewHref(origin, result.token, input.language));
    } catch (error) {
      tab.close();
      notify({
        title: t(
          isCompositionConflict(error)
            ? "pageBuilder.page.compositionConflict"
            : "pageBuilder.page.preview.unavailable"
        ),
        tone: "error"
      });
    } finally {
      setBusy(false);
    }
  }
  return { metadataRef, blogRef, busy, open };
}
