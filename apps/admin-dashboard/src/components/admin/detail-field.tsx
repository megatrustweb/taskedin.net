import type { ReactNode } from "react";

export function DetailField({ children, label }: Readonly<{ children: ReactNode; label: string }>) {
  return (
    <div className="card admin-detail-field">
      <strong>{label}</strong>
      <div>{children}</div>
    </div>
  );
}
