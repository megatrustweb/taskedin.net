"use client";

import type {
  AdminRoleSummary,
  AdminStaff,
  CreateStaffInput,
  UpdateStaffInput
} from "@taskedin/shared-types-validation";
import { Plus } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ConfirmationDialog } from "../../../components/confirmation-dialog";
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
import type { StaffLifecycleAction } from "../api";
import {
  parseStaffQuery,
  serializeStaffQuery,
  staffQueryWithoutDialog,
  type StaffQueryState
} from "../query";
import { StaffDialog } from "./staff-dialog";
import { StaffDeleteDialog } from "./staff-delete-dialog";
import { StaffPasswordDialog } from "./staff-password-dialog";
import { StaffFilters } from "./staff-filters";
import { StaffTable } from "./staff-table";
import { canEditStaff } from "./staff-actions";
import styles from "./staff.module.css";

const emptyPagination: PaginationMeta = {
  page: 1,
  pageSize: 20,
  totalItems: 0,
  totalPages: 0,
  hasPreviousPage: false,
  hasNextPage: false
};

export function StaffPage() {
  const { api, refresh: refreshSession, staff: currentStaff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const query = useMemo(() => parseStaffQuery(new URLSearchParams(queryString)), [queryString]);
  const canRead = hasPermission(currentStaff, "staff.read");
  const canWrite = hasPermission(currentStaff, "staff.write");
  const canDelete = canWrite && hasPermission(currentStaff, "staff.delete");
  const [deleting, setDeleting] = useState<AdminStaff | null>(null);
  const [changing, setChanging] = useState<AdminStaff | null>(null);
  const [items, setItems] = useState<AdminStaff[]>([]);
  const [roleOptions, setRoleOptions] = useState<AdminRoleSummary[]>([]);
  const [grantable, setGrantable] = useState<ReadonlySet<string>>(new Set());
  const isSuper = currentStaff?.role?.key === "super_admin";
  const canManage = useCallback(
    (item: AdminStaff) => isSuper || grantable.has(item.role.id),
    [isSuper, grantable]
  );
  const [pagination, setPagination] = useState(emptyPagination);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editingStaff, setEditingStaff] = useState<AdminStaff | null>(null);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [editingError, setEditingError] = useState<string | null>(null);
  const [roleOptionsLoading, setRoleOptionsLoading] = useState(true);
  const [roleOptionsError, setRoleOptionsError] = useState<string | null>(null);
  const [lifecycle, setLifecycle] = useState<{
    action: StaffLifecycleAction;
    staff: AdminStaff;
  } | null>(null);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  const navigate = useCallback(
    (next: StaffQueryState) => {
      router.replace(`/administration/staff?${serializeStaffQuery(next)}`, { scroll: false });
    },
    [router]
  );

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    void api.administration
      .listStaff({
        ...(query.search ? { search: query.search } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.roleId ? { roleId: query.roleId } : {}),
        ...(query.roleKind ? { roleKind: query.roleKind } : {}),
        ...(query.lastLogin ? { lastLogin: query.lastLogin } : {}),
        ...(query.createdFrom ? { createdFrom: query.createdFrom } : {}),
        ...(query.createdTo ? { createdTo: query.createdTo } : {}),
        sortBy: query.sortBy,
        sortDirection: query.sortDirection,
        page: query.page,
        pageSize: query.pageSize
      })
      .then((response) => {
        if (!active) return;
        setItems(response.items);
        setRoleOptions((current) => {
          const combined = new Map(current.map((role) => [role.id, role]));
          response.items.forEach((item) => combined.set(item.role.id, item.role));
          return [...combined.values()];
        });
        setPagination({
          page: response.page,
          pageSize: response.pageSize,
          totalItems: response.total,
          totalPages: response.totalPages,
          hasPreviousPage: response.page > 1,
          hasNextPage: response.page < response.totalPages
        });
        if (response.totalPages > 0 && response.page > response.totalPages) {
          navigate({ ...query, page: response.totalPages });
        }
      })
      .catch((reason) => {
        if (active) setError(localizeAdminError(reason, i18n, "administration.staff.errors.load"));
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
    if (!canRead) {
      setRoleOptionsLoading(false);
      return;
    }
    let active = true;
    setRoleOptionsLoading(true);
    setRoleOptionsError(null);
    void Promise.all([
      api.administration.staffRoleOptions(),
      canWrite && !isSuper ? api.rolesAdministration.listAllRoles() : null
    ])
      .then(([roles, all]) => {
        if (!active) return;
        setRoleOptions(roles);
        setGrantable(
          new Set(
            all
              ?.filter(
                (role) =>
                  role.key !== "super_admin" &&
                  role.permissionKeys.every((key) => currentStaff?.permissions.includes(key))
              )
              .map((role) => role.id)
          )
        );
      })
      .catch((reason) => {
        if (active) {
          setRoleOptionsError(
            localizeAdminError(reason, i18n, "administration.staff.errors.roleOptions")
          );
        }
      })
      .finally(() => {
        if (active) setRoleOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canRead, canWrite, isSuper, currentStaff, i18n, reloadKey]);

  useEffect(() => {
    if (!canWrite || query.dialog !== "edit" || !query.id) {
      setEditingStaff(null);
      setDialogLoading(false);
      return;
    }
    const listed = items.find((item) => item.id === query.id);
    if (listed) {
      if (!roleOptionsLoading && !canManage(listed)) {
        setError(t("common.errors.forbidden"));
        navigate(staffQueryWithoutDialog(query));
        return;
      }
      if (!canEditStaff(listed.status, canWrite)) {
        setEditingStaff(null);
        setEditingError(null);
        setError(t("administration.staff.errors.archivedReadOnly"));
        navigate(staffQueryWithoutDialog(query));
        return;
      }
      setEditingStaff(listed);
      setEditingError(null);
      return;
    }
    let active = true;
    setDialogLoading(true);
    setEditingError(null);
    void api.administration
      .getStaff(query.id)
      .then((item) => {
        if (!active) return;
        if (!roleOptionsLoading && !canManage(item)) {
          setError(t("common.errors.forbidden"));
          navigate(staffQueryWithoutDialog(query));
          return;
        }
        if (!canEditStaff(item.status, canWrite)) {
          setEditingStaff(null);
          setEditingError(null);
          setError(t("administration.staff.errors.archivedReadOnly"));
          navigate(staffQueryWithoutDialog(query));
          return;
        }
        setEditingStaff(item);
      })
      .catch((reason) => {
        if (active) {
          setEditingError(localizeAdminError(reason, i18n, "administration.staff.errors.loadOne"));
        }
      })
      .finally(() => {
        if (active) setDialogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, canWrite, canManage, roleOptionsLoading, i18n, items, navigate, query, t]);

  const closeDialog = () => navigate(staffQueryWithoutDialog(query));
  const saveStaff = async (input: CreateStaffInput | UpdateStaffInput) => {
    const isUpdate = "expectedVersion" in input;
    if (isUpdate) {
      if (
        !query.id ||
        editingStaff?.id !== query.id ||
        !canEditStaff(editingStaff.status, canWrite)
      ) {
        throw new Error("Invalid staff edit state.");
      }
      await api.administration.updateStaff(query.id, input);
    } else {
      if (query.dialog !== "create") throw new Error("Invalid staff create state.");
      await api.administration.createStaff(input);
    }
    if (isUpdate && query.id === currentStaff?.id) await refreshSession();
    setFeedback(
      t(
        isUpdate ? "administration.staff.feedback.updated" : "administration.staff.feedback.created"
      )
    );
    closeDialog();
    setReloadKey((value) => value + 1);
  };

  const confirmLifecycle = async () => {
    if (!lifecycle) return;
    setLifecycleBusy(true);
    try {
      await api.administration.changeStaffStatus(
        lifecycle.staff.id,
        lifecycle.action,
        lifecycle.staff.version
      );
      setFeedback(t(`administration.staff.feedback.${lifecycle.action}`));
      setLifecycle(null);
      setReloadKey((value) => value + 1);
    } catch (reason) {
      setError(localizeAdminError(reason, i18n, "administration.staff.errors.status"));
    } finally {
      setLifecycleBusy(false);
    }
  };

  if (!canRead) return <ErrorState message={t("common.errors.forbidden")} />;
  if (shouldShowInitialAdminListSkeleton({ hasLoaded, isLoading })) {
    return <AdminContentSkeleton variant="pages-list" />;
  }

  return (
    <div className="pages-manager">
      <PageHeading
        actions={
          canWrite ? (
            <Button onClick={() => navigate({ ...query, dialog: "create", id: "" })} type="button">
              <Plus aria-hidden size={17} /> {t("administration.staff.actions.add")}
            </Button>
          ) : null
        }
        description={t("administration.staff.description")}
        title={t("administration.staff.title")}
      />
      {feedback ? (
        <div className={`notice ${styles.success}`} role="status">
          {feedback}
        </div>
      ) : null}
      {error ? <ErrorState message={error} /> : null}
      <StaffFilters onChange={navigate} query={query} roleOptions={roleOptions} />
      <section className="panel pages-table-panel">
        <StaffTable
          canManage={canManage}
          onDelete={canDelete ? setDeleting : undefined}
          onPassword={canWrite && isSuper ? setChanging : undefined}
          sort={{
            columnId: query.sortBy,
            direction: query.sortDirection === "asc" ? "ascending" : "descending"
          }}
          onSort={(column) =>
            navigate({
              ...query,
              page: 1,
              sortBy: column as StaffQueryState["sortBy"],
              sortDirection:
                query.sortBy === column && query.sortDirection === "asc" ? "desc" : "asc"
            })
          }
          canWrite={canWrite}
          currentStaffId={currentStaff?.id ?? ""}
          isLoading={isLoading}
          onEdit={(item) => navigate({ ...query, dialog: "edit", id: item.id })}
          onLifecycle={(item, action) => setLifecycle({ action, staff: item })}
          onPageChange={(page) => navigate({ ...query, page })}
          onPageSizeChange={(pageSize) =>
            navigate({ ...query, page: 1, pageSize: pageSize as StaffQueryState["pageSize"] })
          }
          pagination={pagination}
          staff={items}
        />
      </section>
      {canWrite ? (
        <StaffDialog
          isLoading={dialogLoading || roleOptionsLoading}
          loadError={editingError ?? roleOptionsError}
          mode={query.dialog === "edit" ? "edit" : "create"}
          onClose={closeDialog}
          onSave={saveStaff}
          open={query.dialog === "create" || query.dialog === "edit"}
          roleOptions={isSuper ? roleOptions : roleOptions.filter((role) => grantable.has(role.id))}
          staff={query.dialog === "edit" ? editingStaff : null}
        />
      ) : null}
      {changing && canWrite && isSuper ? (
        <StaffPasswordDialog
          target={changing}
          onClose={() => setChanging(null)}
          onChanged={() => {
            if (changing.id === currentStaff?.id) return void refreshSession();
            setFeedback(t("system.access.staffDone"));
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {deleting && canDelete ? (
        <StaffDeleteDialog
          target={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            setFeedback(t("administration.staff.delete.success"));
            setReloadKey((key) => key + 1);
          }}
        />
      ) : null}
      {lifecycle ? (
        <ConfirmationDialog
          confirmLabel={t(`administration.staff.actions.${lifecycle.action}`)}
          description={t(`administration.staff.confirm.${lifecycle.action}.description`, {
            name: lifecycle.staff.displayName
          })}
          isBusy={lifecycleBusy}
          onCancel={() => setLifecycle(null)}
          onConfirm={() => void confirmLifecycle()}
          title={t(`administration.staff.confirm.${lifecycle.action}.title`)}
          tone={
            lifecycle.action === "enable" || lifecycle.action === "restore" ? "primary" : "danger"
          }
        />
      ) : null}
    </div>
  );
}
