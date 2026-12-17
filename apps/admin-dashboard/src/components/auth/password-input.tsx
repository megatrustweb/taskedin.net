"use client";

import { useState, type ComponentPropsWithRef } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { GlobalTooltip } from "../global-tooltip";
import { TextInput } from "../ui";

export function PasswordInput(props: Omit<ComponentPropsWithRef<"input">, "type">) {
  const [show, setShow] = useState(false);
  const { t } = useAdminI18n();
  const label = t(show ? "auth.login.hidePassword" : "auth.login.showPassword");
  return (
    <div className="password-input-control" dir="ltr">
      <TextInput {...props} type={show ? "text" : "password"} />
      <GlobalTooltip content={label}>
        <button
          className="password-visibility-button"
          aria-label={label}
          aria-pressed={show}
          type="button"
          disabled={props.disabled}
          onClick={() => setShow((current) => !current)}
        >
          {show ? <EyeOff aria-hidden size={18} /> : <Eye aria-hidden size={18} />}
        </button>
      </GlobalTooltip>
    </div>
  );
}
