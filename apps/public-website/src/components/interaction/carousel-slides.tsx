import { cloneElement, isValidElement, type ReactNode } from "react";

export function CarouselSlides({
  activeIndex,
  cards,
  copyIndexes,
  onFocusItem,
  preloadShowcaseImages,
  widgetId
}: Readonly<{
  activeIndex: number;
  cards: readonly ReactNode[];
  copyIndexes: readonly number[];
  onFocusItem?: (index: number) => void;
  preloadShowcaseImages: boolean;
  widgetId: string;
}>) {
  // Only originals participate in keyboard and assistive navigation. When a
  // linked card continues across the seam, its visible copy still accepts a click.
  return copyIndexes.flatMap((copyIndex) =>
    cards.map((card, logicalIndex) => {
      const clone = copyIndex !== 1;
      const linkCopy =
        clone &&
        preloadShowcaseImages &&
        isValidElement<{ tabIndex?: number }>(card) &&
        card.type === "a";
      return (
        <div
          aria-hidden={clone || undefined}
          className="home-carousel__slide"
          data-carousel-active={logicalIndex === activeIndex ? "true" : "false"}
          data-carousel-copy={copyIndex}
          data-carousel-index={logicalIndex}
          inert={(clone && !linkCopy) || undefined}
          key={`${widgetId}-${copyIndex}-${logicalIndex}`}
          onFocusCapture={onFocusItem && !clone ? () => onFocusItem(logicalIndex) : undefined}
          onMouseDown={linkCopy ? (event) => event.preventDefault() : undefined}
          role={clone ? "presentation" : "listitem"}
        >
          {linkCopy ? cloneElement(card, { tabIndex: -1 }) : card}
        </div>
      );
    })
  );
}
