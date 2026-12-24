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

// Keep separators in the LTR URL even when two adjacent slugs read RTL.
// Markup alone isolates the segments, so copying the text preserves the URL.
export function BidiUrl({ children }: Readonly<{ children: string }>) {
  const nonAscii = /\P{ASCII}/u;
  return (
    <BidiIsolate kind="technical">
      {nonAscii.test(children)
        ? children.split(/([/?#&=]+)/u).map((part, index) =>
            nonAscii.test(part) ? (
              <bdi dir="auto" key={index}>
                {part}
              </bdi>
            ) : (
              part
            )
          )
        : children}
    </BidiIsolate>
  );
}
