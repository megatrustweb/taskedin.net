import type { HTMLAttributes, ReactNode } from "react";

export function BidiIsolate({
  children,
  className,
  kind,
  ...props
}: Readonly<
  HTMLAttributes<HTMLElement> & {
    children: ReactNode;
    kind: "authored" | "technical";
  }
>) {
  return (
    <bdi
      {...props}
      className={`admin-bidi-isolate${className ? ` ${className}` : ""}`}
      dir={kind === "technical" ? "ltr" : "auto"}
    >
      {children}
    </bdi>
  );
}
