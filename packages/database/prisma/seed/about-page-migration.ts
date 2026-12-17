type JsonObject = Record<string, unknown>;

export type AboutPageWidgetCandidate = {
  contentEn: JsonObject;
  key: string;
  ordering: number;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function isLegacyAboutPlaceholderComposition(
  candidates: readonly AboutPageWidgetCandidate[]
) {
  if (candidates.length !== 3) return false;
  const widgets = [...candidates].sort((left, right) => left.ordering - right.ordering);
  const [hero, body, cta] = widgets;
  if (!hero || !body || !cta) return false;

  return (
    hero.key === "inner_hero" &&
    hero.ordering === 0 &&
    text(hero.contentEn.title) === "About" &&
    text(hero.contentEn.description) ===
      "Local development placeholder. TBD - to be provided by client." &&
    body.key === "rich_text" &&
    body.ordering === 1 &&
    text(body.contentEn.html) ===
      "<p>Local development placeholder. TBD - to be provided by client.</p>" &&
    cta.key === "cta_banner" &&
    cta.ordering === 2 &&
    text(cta.contentEn.title) === "Start locally" &&
    text(cta.contentEn.primaryCtaLabel) === "Placeholder CTA"
  );
}
