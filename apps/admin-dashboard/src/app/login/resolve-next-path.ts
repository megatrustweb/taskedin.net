export function resolveNextPath(nextPath?: string | null) {
  const candidate =
    nextPath === undefined ? new URLSearchParams(window.location.search).get("next") : nextPath;
  if (!candidate || !candidate.startsWith("/")) return "/";

  let decoded: string;
  try {
    decoded = decodeURIComponent(candidate);
  } catch {
    return "/";
  }
  if (
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    Array.from(decoded).some((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint <= 31 || codePoint === 127;
    })
  ) {
    return "/";
  }

  try {
    const destination = new URL(candidate, "https://admin.taskedin.local");
    if (destination.origin !== "https://admin.taskedin.local") return "/";
    return `${destination.pathname}${destination.search}`;
  } catch {
    return "/";
  }
}
