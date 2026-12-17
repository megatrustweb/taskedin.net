const maximumPopupNameLength = 160;

export function popupCopyNames(popup: { nameAr: string; nameEn: string }) {
  return {
    nameAr: prependPrefix(popup.nameAr, "نسخة من "),
    nameEn: appendSuffix(popup.nameEn, " Copy")
  };
}

function prependPrefix(value: string, prefix: string) {
  return `${prefix}${value.slice(0, maximumPopupNameLength - prefix.length).trimStart()}`;
}

function appendSuffix(value: string, suffix: string) {
  return `${value.slice(0, maximumPopupNameLength - suffix.length).trimEnd()}${suffix}`;
}
