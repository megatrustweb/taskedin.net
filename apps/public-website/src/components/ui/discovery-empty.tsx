import { FileText, LayoutGrid, Search } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./discovery-empty.module.css";

export function DiscoveryEmpty({
  kind,
  message,
  language,
  children
}: Readonly<{
  kind: "articles" | "features";
  message: string;
  language: "ar" | "en";
  children?: ReactNode;
}>) {
  const Icon = kind === "articles" ? FileText : LayoutGrid;
  const owner = kind === "articles" ? "blogs-index-empty" : "features-listing__empty";
  return (
    <div className={owner + " " + styles.panel} data-empty-results={kind}>
      <span className={styles.art} aria-hidden="true">
        <Icon size={44} strokeWidth={1.45} />
        <Search className={styles.lens} size={36} strokeWidth={2.4} />
      </span>
      <p className={styles.message} role="status">
        {message}
      </p>
      {kind === "features" && children && (
        <p className={styles.hint}>
          {language === "ar"
            ? "جرّب كلمة أخرى أو امسح الفلاتر لعرض كل النتائج."
            : "Try another keyword or clear the filters to see all results."}
        </p>
      )}
      {children}
    </div>
  );
}
