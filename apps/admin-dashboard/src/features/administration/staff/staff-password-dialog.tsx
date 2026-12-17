"use client";

import type { AdminStaff } from "@taskedin/shared-types-validation";
import { PasswordInput } from "../../../components/auth/password-input";
import { Field } from "../../../components/ui";
import { Confirm, useAccess } from "../../system/access/shared";

type Props = { target: AdminStaff; onClose: () => void; onChanged: () => void };
export function StaffPasswordDialog({ target, onClose, onChanged }: Props) {
  const { api, label } = useAccess();
  return (
    <Confirm
      title={label("changePassword") + " · " + target.displayName}
      description={label("staffPasswordHint")}
      close={onClose}
      validate={(data) =>
        data.get("newPassword") === data.get("repeat") ? undefined : label("staffMatch")
      }
      submit={async (proof, data) => {
        await api.post("/staff/" + target.id + "/password", {
          ...proof,
          expectedVersion: target.version,
          newPassword: data.get("newPassword")
        });
        onChanged();
      }}
    >
      <strong dir="ltr">{target.email}</strong>
      <Field label={label("staffNew")} htmlFor="new-staff-password">
        <PasswordInput
          id="new-staff-password"
          name="newPassword"
          required
          minLength={12}
          maxLength={256}
          autoComplete="new-password"
        />
      </Field>
      <Field label={label("staffRepeat")} htmlFor="confirm-staff-password">
        <PasswordInput
          id="confirm-staff-password"
          name="repeat"
          required
          minLength={12}
          maxLength={256}
          autoComplete="new-password"
        />
      </Field>
    </Confirm>
  );
}
