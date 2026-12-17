export function testimonialInitials(name: string, language: "ar" | "en") {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  const selectedWords = words.length > 1 ? [words[0], words.at(-1)] : words;
  return selectedWords
    .map(
      (word) => Array.from(word ?? "").find((character) => /[\p{L}\p{N}]/u.test(character)) ?? ""
    )
    .join("")
    .toLocaleUpperCase(language);
}
