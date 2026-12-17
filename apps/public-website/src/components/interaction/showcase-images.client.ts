"use client";

const imagesAhead = 2;

export function showcaseImageWindow(index: number, length: number, loop: boolean) {
  if (index < 0 || index >= length) return [];
  const available = loop ? length : length - index;
  return Array.from(
    { length: Math.min(available, imagesAhead + 1) },
    (_, offset) => (index + offset) % length
  );
}

function prepareImage(image: HTMLImageElement) {
  const picture = image.parentElement!;
  const loaded = () => {
    picture.dataset.imageState = "ready";
  };
  const failed = () => {
    // ResilientCmsMedia owns the accessible missing-image fallback.
    delete picture.dataset.imageState;
  };

  image.addEventListener("load", loaded);
  image.addEventListener("error", failed);
  // Promote the existing responsive image so the browser selects the correct
  // source, shares cached requests and never fetches a second fallback URL.
  image.loading = "eager";
  if (!image.complete) picture.dataset.imageState = "loading";
  else if (image.naturalWidth > 0) loaded();
  else failed();

  return () => {
    image.removeEventListener("load", loaded);
    image.removeEventListener("error", failed);
    delete picture.dataset.imageState;
  };
}

export function observeShowcaseImages(rail: HTMLElement, loop: boolean) {
  const slides = Array.from(rail.children);
  const originals = slides.filter((slide) => slide.getAttribute("data-carousel-copy") === "1");
  const prepared = new Map<HTMLImageElement, () => void>();

  const prepare = (slide: Element) => {
    const image = slide.querySelector<HTMLImageElement>(".home-card__media .cms-media > img");
    if (image && !prepared.has(image)) prepared.set(image, prepareImage(image));
  };
  const approach = (slide: Element) => {
    const index = Number(slide.getAttribute("data-carousel-index"));
    // A clone crossing a loop seam should show its image, but only one copy
    // of each upcoming card needs to start loading.
    prepare(slide);
    for (const next of showcaseImageWindow(index, originals.length, loop)) {
      prepare(originals[next]!);
    }
  };

  // Observe the visible edge of the rail, including during a native touch drag.
  // Selection alone can lag behind a swipe and omits extra cards on wide screens.
  let observer: IntersectionObserver | undefined;
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        if (!observer) return;
        for (const entry of entries) {
          if (entry.isIntersecting) approach(entry.target);
        }
      },
      { rootMargin: "320px 0px" }
    );
    for (const slide of slides) observer.observe(slide);
  } else if (originals[0]) {
    approach(originals[0]);
  }

  return () => {
    observer?.disconnect();
    observer = undefined;
    for (const dispose of prepared.values()) dispose();
  };
}
