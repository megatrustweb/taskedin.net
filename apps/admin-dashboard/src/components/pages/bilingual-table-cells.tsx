import type { AdminLocale } from "../../i18n/admin-locale";
import { BidiIsolate } from "../bidi-isolate";

type BilingualCellProps = Readonly<{ locale: AdminLocale; ar: string; en: string }>;

export function BilingualTableTitle({ locale, ar, en }: BilingualCellProps) {
  const arabic = locale === "ar";
  return (
    <span className="pages-table-title">
      <strong lang={locale}>{arabic ? ar : en}</strong>
      <span lang={arabic ? "en" : "ar"}>{arabic ? en : ar}</span>
    </span>
  );
}

export function BilingualTableSlug({
  locale,
  ar,
  en,
  prefix = ""
}: BilingualCellProps & Readonly<{ prefix?: string }>) {
  return (
    <div className="pages-table-routes">
      <code>
        <BidiIsolate kind="technical">
          {prefix}
          {locale === "ar" ? ar : en}
        </BidiIsolate>
      </code>
      <code>
        <BidiIsolate kind="technical">
          {prefix}
          {locale === "ar" ? en : ar}
        </BidiIsolate>
      </code>
    </div>
  );
}
