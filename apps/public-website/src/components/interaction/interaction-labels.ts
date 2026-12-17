import { configText } from "../../lib/i18n";
import type { JsonObject, SupportedLanguage } from "../../lib/types";

export type CarouselLabels = {
  carousel: string;
  next: string;
  previous: string;
  slide: string;
  start: string;
  stop: string;
};

export type HeroMotionLabels = {
  pause: string;
  resume: string;
};

const essentialFallbacks: Record<
  SupportedLanguage,
  CarouselLabels & { solution: string; solutions: string }
> = {
  ar: {
    carousel: "عرض شرائح",
    next: "التالي",
    previous: "السابق",
    slide: "شريحة",
    solution: "الحل",
    solutions: "الحلول",
    start: "بدء العرض التلقائي",
    stop: "إيقاف العرض التلقائي"
  },
  en: {
    carousel: "Carousel",
    next: "Next",
    previous: "Previous",
    slide: "Slide",
    solution: "Solution",
    solutions: "Solutions",
    start: "Start autoplay",
    stop: "Stop autoplay"
  }
};

const heroMotionFallbacks: Record<SupportedLanguage, HeroMotionLabels> = {
  ar: {
    pause: "إيقاف حركة الواجهة مؤقتًا",
    resume: "استئناف حركة الواجهة"
  },
  en: {
    pause: "Pause Hero animation",
    resume: "Resume Hero animation"
  }
};

export function heroMotionLabels(language: SupportedLanguage): HeroMotionLabels {
  return heroMotionFallbacks[language];
}

export function carouselLabels(
  language: SupportedLanguage,
  config: JsonObject,
  localizedContent: JsonObject = {}
): CarouselLabels {
  const fallback = essentialFallbacks[language];
  return {
    carousel:
      configText(localizedContent, "carouselLabel") ||
      configText(config, "carouselLabel") ||
      fallback.carousel,
    next:
      configText(localizedContent, "nextLabel") || configText(config, "nextLabel") || fallback.next,
    previous:
      configText(localizedContent, "previousLabel") ||
      configText(config, "previousLabel") ||
      fallback.previous,
    slide:
      configText(localizedContent, "slideLabel") ||
      configText(config, "slideLabel") ||
      fallback.slide,
    start:
      configText(localizedContent, "autoplayStartLabel") ||
      configText(config, "autoplayStartLabel") ||
      fallback.start,
    stop:
      configText(localizedContent, "autoplayStopLabel") ||
      configText(config, "autoplayStopLabel") ||
      fallback.stop
  };
}

export function solutionTabsLabel(language: SupportedLanguage, config: JsonObject) {
  return (
    configText(config, "tabsLabel", "solutionsLabel") || essentialFallbacks[language].solutions
  );
}

export function solutionTabItemLabel(
  language: SupportedLanguage,
  config: JsonObject,
  requestedLabel: string,
  index: number,
  selectedContentOverride = ""
) {
  const label = requestedLabel.trim();
  if (label) return label;
  const base =
    selectedContentOverride.trim() ||
    configText(config, "solutionTabFallbackLabel", "solutionFallbackLabel") ||
    essentialFallbacks[language].solution;
  return `${base} ${index + 1}`;
}
