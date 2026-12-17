"use client";

import type {
  AdminPermissionCatalogue,
  AdminRole,
  AdminRoleDeletePreview,
  CreateRoleInput,
  UpdateRoleInput
} from "@taskedin/shared-types-validation";
import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AdminContentSkeleton,
  shouldShowInitialAdminListSkeleton
} from "../../../components/shell/admin-content-skeleton";
import { Button, ErrorState, PageHeading } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { PaginationMeta } from "../../../lib/types";
import { RoleDeleteDialog } from "./role-delete-dialog";
import { RoleDialog } from "./role-dialog";
import { RoleFilters } from "./role-filters";
import { RoleTable } from "./role-table";
import {
  parseRolesQuery,
  rolesQueryWithoutDialog,
  serializeRolesQuery,
  type RolesQueryState
} from "./query";
import styles from "./roles.module.css";

const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 0,
  hasPreviousPage: false,
  hasNextPage: false
};

export function RolesPage() {
  const { api, refresh: refreshSession, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const query = useMemo(() => parseRolesQuery(new URLSearchParams(queryString)), [queryString]);
  const canRead = hasPermission(staff, "roles.read");
  const canWrite = hasPermission(staff, "roles.write");
  const isSuper = staff?.role?.key === "super_admin";
  const canManage = (role: AdminRole) =>
    isSuper ||
    (!role.isSystem && role.permissionKeys.every((key) => staff?.permissions.includes(key)));
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [roleOptions, setRoleOptions] = useState<AdminRole[]>([]);
  const [catalogue, setCatalogue] = useState<AdminPermissionCatalogue | null>(null);
  const [pagination, setPagination] = useState(emptyPagination);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editingRole, setEditingRole] = useState<AdminRole | null>(null);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [editingError, setEditingError] = useState<string | null>(null);
  const [deletePreview, setDeletePreview] = useState<AdminRoleDeletePreview | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const navigate = useCallback(
    (next: RolesQueryState) => {
      router.replace(`/administration/roles?${serializeRolesQuery(next)}`, { scroll: false });
    },
    [router]
  );

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.rolesAdministration
      .listRoles({
        ...(query.search ? { search: query.search } : {}),
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.assignment ? { assignment: query.assignment } : {}),
        ...(query.module ? { module: query.module } : {}),
        page: query.page,
        pageSize: query.pageSize
      })
      .then((response) => {
        if (!active) return;
        setRoles(response.items);
        setPagination({
          page: response.page,
          pageSize: response.pageSize,
          totalItems: response.total,
          totalPages: response.totalPages,
          hasPreviousPage: response.page > 1,
          hasNextPage: response.page < response.totalPages
        });
        if (response.totalPages > 0 && response.page > response.totalPages)
          navigate({ ...query, page: response.totalPages });
      })
      .catch((reason) => {
        if (active) setError(localizeAdminError(reason, i18n, "administration.roles.errors.load"));
      })
      .finally(() => {
        if (active) {
          setHasLoaded(true);
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [api, canRead, i18n, navigate, query, reloadKey]);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    Promise.all([
      api.rolesAdministration.permissionCatalogue(),
      api.rolesAdministration.listAllRoles()
    ])
      .then(([nextCatalogue, nextRoleOptions]) => {
        if (!active) return;
        setCatalogue(nextCatalogue);
        setRoleOptions(nextRoleOptions);
        setCatalogueError(null);
      })
      .catch((reason) => {
        if (active)
          setCatalogueError(
            localizeAdminError(reason, i18n, "administration.roles.errors.catalogue")
          );
      });
    return () => {
      active = false;
    };
  }, [api, canRead, i18n, reloadKey]);

  useEffect(() => {
    const canOpenDetail =
      (query.dialog === "view" && canRead) || (query.dialog === "edit" && canWrite);
    if (!canOpenDetail || !query.id) {
      setEditingRole(null);
      setEditingError(null);
      setDialogLoading(false);
      return;
    }
    const listed = roles.find((item) => item.id === query.id);
    if (listed) {
      setEditingRole(listed);
      setEditingError(null);
      setDialogLoading(false);
      return;
    }
    let active = true;
    setEditingRole(null);
    setEditingError(null);
    setDialogLoading(true);
    void api.rolesAdministration
      .getRole(query.id)
      .then((item) => {
        if (active) {
          setEditingRole(item);
          setEditingError(null);
        }
      })
      .catch((reason) => {
        if (active)
          setEditingError(localizeAdminError(reason, i18n, "administration.roles.errors.loadOne"));
      })
      .finally(() => {
        if (active) setDialogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, canWrite, i18n, query.dialog, query.id, roles]);

  const deletingRole =
    query.dialog === "delete" ? (roles.find((item) => item.id === query.id) ?? null) : null;
  useEffect(() => {
    if (!canWrite || !deletingRole) {
      setDeletePreview(null);
      return;
    }
    let active = true;
    setDeleteLoading(true);
    setDeleteError(null);
    void api.rolesAdministration
      .roleDeletePreview(deletingRole.id)
      .then((preview) => {
        if (active) setDeletePreview(preview);
      })
      .catch((reason) => {
        if (active)
          setDeleteError(
            localizeAdminError(reason, i18n, "administration.roles.errors.deletePreview")
          );
      })
      .finally(() => {
        if (active) setDeleteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canWrite, deletingRole, i18n]);

  const closeDialog = () => navigate(rolesQueryWithoutDialog(query));
  const saveRole = async (input: CreateRoleInput | UpdateRoleInput) => {
    if ("expectedVersion" in input) {
      if (!editingRole || query.id !== editingRole.id) throw new Error("Invalid role edit state.");
      await api.rolesAdministration.updateRole(editingRole.id, input);
      setFeedback(t("administration.roles.feedback.updated"));
    } else {
      await api.rolesAdministration.createRole(input);
      setFeedback(t("administration.roles.feedback.created"));
    }
    closeDialog();
    setReloadKey((value) => value + 1);
    await refreshSession();
  };

  const deleteRole = async (replacementRoleId?: string) => {
    if (!deletingRole || !deletePreview) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await api.rolesAdministration.deleteRole(deletingRole.id, {
        expectedVersion: deletePreview.version,
        ...(replacementRoleId ? { replacementRoleId } : {})
      });
      setFeedback(t("administration.roles.feedback.deleted"));
      closeDialog();
      setReloadKey((value) => value + 1);
      await refreshSession();
    } catch (reason) {
      setDeleteError(localizeAdminError(reason, i18n, "administration.roles.errors.delete"));
    } finally {
      setDeleteBusy(false);
    }
  };

  if (!canRead) return <ErrorState message={t("common.errors.forbidden")} />;
  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading }))
    return <AdminContentSkeleton variant="pages-list" />;
  return (
    <div className="pages-manager">
      <PageHeading
        actions={
          canWrite ? (
            <Button onClick={() => navigate({ ...query, dialog: "create", id: "" })} type="button">
              <Plus aria-hidden size={17} /> {t("administration.roles.actions.add")}
            </Button>
          ) : null
        }
        description={t("administration.roles.description")}
        title={t("administration.roles.title")}
      />
      {feedback ? (
        <div className={`notice ${styles.success}`} role="status">
          {feedback}
        </div>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      {catalogue?.integrity.status !== "OK" ? (
        <ErrorState message={t("administration.roles.errors.catalogueIntegrity")} />
      ) : null}
      <RoleFilters onChange={navigate} query={query} />
      <section className="panel pages-table-panel">
        <RoleTable
          canWrite={canWrite}
          canManage={canManage}
          isLoading={isLoading}
          onDelete={(role) => navigate({ ...query, dialog: "delete", id: role.id })}
          onEdit={(role) => navigate({ ...query, dialog: "edit", id: role.id })}
          onPageChange={(page) => navigate({ ...query, page })}
          onPageSizeChange={(pageSize) =>
            navigate({ ...query, page: 1, pageSize: pageSize as RolesQueryState["pageSize"] })
          }
          onView={(role) => navigate({ ...query, dialog: "view", id: role.id })}
          pagination={pagination}
          roles={roles}
        />
      </section>
      {canRead ? (
        <RoleDialog
          catalogue={catalogue}
          grantable={isSuper ? undefined : staff?.permissions}
          isLoading={dialogLoading}
          loadError={catalogueError ?? editingError}
          mode={
            query.dialog === "view" || (editingRole && !canManage(editingRole))
              ? "view"
              : query.dialog === "edit"
                ? "edit"
                : "create"
          }
          onClose={closeDialog}
          onSave={saveRole}
          open={
            query.dialog === "view" ||
            (canWrite && (query.dialog === "create" || query.dialog === "edit"))
          }
          role={query.dialog === "view" || query.dialog === "edit" ? editingRole : null}
          roleOptions={roleOptions.filter(
            (role) =>
              isSuper || role.permissionKeys.every((key) => staff?.permissions.includes(key))
          )}
        />
      ) : null}
      {canWrite && deletingRole && canManage(deletingRole) ? (
        <RoleDeleteDialog
          error={deleteError}
          isBusy={deleteBusy}
          isLoading={deleteLoading}
          onCancel={closeDialog}
          onConfirm={(replacementRoleId) => void deleteRole(replacementRoleId)}
          preview={deletePreview}
          role={deletingRole}
          roleOptions={roleOptions.filter(
            (role) =>
              isSuper || role.permissionKeys.every((key) => staff?.permissions.includes(key))
          )}
        />
      ) : null}
    </div>
  );
}
