import { heroAccentDefaults } from "@taskedin/shared-types-validation/block-icons";
import { FeatureCategoryIcon } from "./feature-category-icon";
import { configText, contentItems, itemObject } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

function customColor(value: unknown) {
  return typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value) ? value : undefined;
}

type SymbolItem = ReturnType<typeof contentItems>[number];
export function WidgetSymbol({
  item,
  language,
  mediaById,
  accent = false
}: Readonly<
  Pick<WidgetBlockProps, "language" | "mediaById"> & { item: SymbolItem; accent?: boolean }
>) {
  const entry = itemObject(item);
  const transparent = accent && entry.showBackground === false;
  return (
    <span
      className={accent ? "hero-accents__icon" : "about-story__symbol"}
      data-transparent={transparent || undefined}
      aria-hidden="true"
      style={{
        color: customColor(entry.iconColor),
        backgroundColor: transparent ? undefined : customColor(entry.backgroundColor)
      }}
    >
      <FeatureCategoryIcon
        iconKey={configText(entry, "iconKey") || (accent ? "badge-check" : "check")}
        iconMediaId={configText(entry, "iconMediaId")}
        language={language}
        mediaById={mediaById}
      />
    </span>
  );
}

export function HeroAccents({
  widget,
  language,
  mediaById,
  preset
}: Readonly<
  Pick<WidgetBlockProps, "language" | "mediaById" | "widget"> & {
    preset: keyof typeof heroAccentDefaults;
  }
>) {
  const items = Array.isArray(widget.content.accents)
    ? contentItems(widget, "accents").slice(0, 5)
    : heroAccentDefaults[preset];
  if (!items.length) return null;
  return (
    <div className="hero-accents" aria-hidden="true" data-count={items.length}>
      {items.map((item, index) => (
        <WidgetSymbol
          key={configText(itemObject(item), "id") || index}
          item={item}
          language={language}
          mediaById={mediaById}
          accent
        />
      ))}
    </div>
  );
}
