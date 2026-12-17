import { Fragment } from "react";

import { formatLocalizedNumber, localizeNumericText } from "../../lib/localized-number";
import type { SupportedLanguage } from "../../lib/types";

const numericRunPattern =
  /([+\-−]?[0-9\u0660-\u0669\u06f0-\u06f9]+(?:[.,\u060c\u066b\u066c/][0-9\u0660-\u0669\u06f0-\u06f9]+)*(?:[%\u066a+])?)/gu;
const completeNumericRunPattern =
  /^[+\-−]?[0-9\u0660-\u0669\u06f0-\u06f9]+(?:[.,\u060c\u066b\u066c/][0-9\u0660-\u0669\u06f0-\u06f9]+)*(?:[%\u066a+])?$/u;

function numericClassName(className?: string) {
  return ["cms-localized-number", className].filter(Boolean).join(" ");
}

export function LocalizedNumber({
  className,
  language,
  options,
  value
}: Readonly<{
  className?: string;
  language: SupportedLanguage;
  options?: Intl.NumberFormatOptions;
  value: number | string;
}>) {
  const text =
    typeof value === "number"
      ? formatLocalizedNumber(value, language, options)
      : localizeNumericText(value, language);
  if (language === "en") return <>{text}</>;
  return (
    <bdi className={numericClassName(className)} dir="ltr" lang={language}>
      {text}
    </bdi>
  );
}

export function LocalizedTextWithNumbers({
  language,
  text
}: Readonly<{
  language: SupportedLanguage;
  text: string;
}>) {
  const parts = text.split(numericRunPattern);
  return parts.map((part, index) =>
    completeNumericRunPattern.test(part) ? (
      <LocalizedNumber key={`${part}-${index}`} language={language} value={part} />
    ) : (
      <Fragment key={`${part}-${index}`}>{part}</Fragment>
    )
  );
}
