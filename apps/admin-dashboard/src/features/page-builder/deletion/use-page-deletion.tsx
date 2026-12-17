"use client";

import { useState } from "react";
import { localizedPageValue } from "../../../components/pages/page-localization";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { CmsPage } from "../../../lib/types";
import { DeletionDialog } from "./deletion-dialog";

export function usePageDeletion(enabled: boolean, onDeleted: (id: string) => void) {
  const { locale } = useAdminI18n();
  const [page, setPage] = useState<CmsPage>();
  const dialog =
    enabled && page ? (
      <DeletionDialog
        key={page.id}
        kind="page"
        id={page.id}
        name={localizedPageValue(locale, { ar: page.titleAr, en: page.titleEn }, page.id)}
        onClose={() => setPage(undefined)}
        onDeleted={(id) => {
          setPage(undefined);
          onDeleted(id);
        }}
      />
    ) : null;
  return { onDelete: enabled ? setPage : undefined, dialog };
}
