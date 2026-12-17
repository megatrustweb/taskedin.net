"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, LoadingState } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { FooterSection, NavigationItem } from "../../lib/types";
import { NavigationForm } from "./navigation-form";
import { FooterForm } from "./footer/footer-form";
import type { StructureKind } from "./structure-shared";
import { useStructureData } from "./use-structure-data";

export function StructureEditorPage({ kind, id }: Readonly<{ kind: StructureKind; id?: string }>) {
  const { api, staff } = useAuth();
  const { locale, t } = useAdminI18n();
  const router = useRouter();
  const params = useSearchParams();
  const data = useStructureData();
  const [item, setItem] = useState<NavigationItem | FooterSection | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [revision, setRevision] = useState(0);
  const canRead = hasPermission(staff, "navigation.read");
  const canWrite = hasPermission(staff, "navigation.write");
  const language =
    params.get("language") === "ar" ? "ar" : params.get("language") === "en" ? "en" : locale;
  useEffect(() => {
    if (!id) {
      setItem(null);
      setLoading(false);
      setSaved(false);
      return;
    }
    if (!canRead) return;
    let active = true;
    setLoading(true);
    setError(false);
    void (kind === "navigation" ? api.navigationItem(id) : api.footerSection(id))
      .then((value) => {
        if (active) setItem(value);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, kind, id, revision, canRead]);
  if (!canRead) return <div className="notice">{t("structure.readOnly")}</div>;
  if (loading || data.isLoading) return <LoadingState />;
  if (error || data.error || (id && !item))
    return (
      <div className="notice" role="alert">
        {t("structure.loadFailed")}{" "}
        <Button
          onClick={() => {
            setRevision((value) => value + 1);
            data.reload();
          }}
        >
          {t("structure.retry")}
        </Button>
      </div>
    );
  const onSaved = (value: NavigationItem | FooterSection) => {
    setSaved(true);
    if (!id) router.replace(`/site/${kind}/${value.id}`);
    else setItem(value);
  };
  return (
    <>
      <div role="status">{saved ? <div className="notice">{t("structure.saved")}</div> : null}</div>
      {kind === "navigation" ? (
        <NavigationForm
          key={`${id ?? "new"}-${item?.version ?? 0}`}
          initial={item as NavigationItem | undefined}
          language={language}
          data={data}
          canWrite={canWrite}
          onSaved={onSaved}
          onEdit={() => setSaved(false)}
          onReload={() => setRevision((value) => value + 1)}
        />
      ) : (
        <FooterForm
          key={`${id ?? "new"}-${item?.version ?? 0}`}
          initial={item as FooterSection | undefined}
          language={language}
          data={data}
          canWrite={canWrite}
          onSaved={onSaved}
          onEdit={() => setSaved(false)}
          onReload={() => setRevision((value) => value + 1)}
        />
      )}
    </>
  );
}
