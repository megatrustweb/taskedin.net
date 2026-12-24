import { ApiClientError } from "../../lib/api-client";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";

export function useOdooError() {
  const { t } = useAdminI18n();
  return (cause: unknown) => {
    if (cause instanceof ApiClientError) {
      if (cause.status === 409) return t("connection.changed");
      if (cause.status >= 500) return t("connection.unavailable");
    }
    return undefined;
  };
}
