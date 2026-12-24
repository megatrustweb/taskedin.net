import {
  blockButtonStyle,
  cardButtonSlot,
  type BlockButtonStyle
} from "@taskedin/shared-types-validation/button-styles";
import { BlockIcon } from "../ui/block-icon";
import { CmsMedia } from "../ui/cms-media";
import { selectPublicMedia } from "../../lib/public-media";
import { RunningBorder } from "../ui/running-border";
import { AboutAccentGrid } from "../interaction/pointer-glow-grid.client";
import { Images } from "lucide-react";
import { AboutHeading, AboutWidgetFrame, aboutPresentation } from "./about-layout";

import { AboutOriginTimelineIsland } from "../interaction/about-origin-timeline-island.client";
import { AboutCapabilityRail } from "./about-capability-rail";

import { FormattedManagedText } from "../ui/formatted-managed-text";
import {
  ActionLink,
  configText,
  contentItems,
  contentText,
  hasHeading,
  itemObject,
  itemText,
  resolveRepeatedItemDestination,
  WidgetActions,
  WidgetMedia
} from "./home-widget-helpers";
import { LogoMarquee, type LogoMarqueeItem } from "./logo-marquee";
import type { AboutCapablePublicWidgetPresentation, WidgetBlockProps } from "./widget-types";
import { HeroAccents, WidgetSymbol } from "./hero-accents";
import { WorkspaceExamples, buildAboutTimelineItems } from "./about-experience-parts";

function localizedMediaId(props: Pick<WidgetBlockProps, "language" | "widget">) {
  return configText(
    props.widget.config,
    props.language === "ar" ? "mediaIdAr" : "mediaIdEn",
    "mediaId",
    "imageMediaId"
  );
}

function AboutHeroWidget(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  if (!hasHeading(widget)) return null;
  return (
    <AboutWidgetFrame className="about-hero" headingId={`${widget.id}-heading`} widget={widget}>
      <div className="about-hero__copy">
        <AboutHeading level={1} widget={widget} />
        <WidgetActions {...props} />
      </div>
      <div className="about-hero__media">
        <WidgetMedia
          fallbackAlt={contentText(widget, "mediaAlt", "title")}
          language={language}
          mediaById={mediaById}
          mediaId={localizedMediaId(props)}
          priority
          required
          sizes="(max-width: 839px) 94vw, 48vw"
        />
        {localizedMediaId(props) ? <HeroAccents {...props} preset="aboutHero" /> : null}
      </div>
    </AboutWidgetFrame>
  );
}

function AboutCard({
  buttonStyle,
  item,
  bootstrap,
  language,
  mediaById,
  preset
}: Readonly<{
  buttonStyle?: BlockButtonStyle;
  item: ReturnType<typeof contentItems>[number];
  bootstrap: WidgetBlockProps["bootstrap"];
  language: WidgetBlockProps["language"];
  mediaById: WidgetBlockProps["mediaById"];
  preset: "aboutReasons" | "aboutPrinciples" | "aboutResults";
}>) {
  const object = itemObject(item);
  const title = itemText(item, "title", "label");
  const description = itemText(item, "description", "body");
  const iconMediaId = configText(object, "iconMediaId");
  const value = itemText(item, "value");
  const iconKey = configText(object, "iconKey");
  const actionLabel = itemText(item, "ctaLabel", "buttonLabel");
  const action = resolveRepeatedItemDestination({ bootstrap, language }, item);
  return (
    <article className={`about-card about-card--${preset}`}>
      {preset === "aboutPrinciples" && object.showBorderGlow !== false && <RunningBorder />}
      {iconMediaId && preset !== "aboutResults" ? (
        <WidgetMedia
          decorative
          fallbackAlt=""
          language={language}
          mediaById={mediaById}
          mediaId={iconMediaId}
          sizes={preset === "aboutReasons" ? "56px" : "(width < 1200px) 224px, 300px"}
          wrapperClassName="about-card__icon"
        />
      ) : preset === "aboutReasons" && iconKey ? (
        <span className="about-card__icon">
          <BlockIcon iconKey={iconKey} size={29} />
        </span>
      ) : null}
      {value ? <strong className="about-card__value">{value}</strong> : null}
      {title ? <h3>{title}</h3> : null}
      {description ? <FormattedManagedText text={description} /> : null}
      {action ? (
        <ActionLink
          buttonStyle={buttonStyle}
          href={action.href}
          label={actionLabel}
          newTab={action.newTab}
          variant="text"
        />
      ) : null}
    </article>
  );
}

function AboutCardsWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, mediaById, widget } = props;
  const presentation = aboutPresentation(widget);
  if (presentation.widgetKey !== "cards_grid") return null;
  const preset = presentation.preset;
  if (preset === "aboutCapabilities") return <AboutCapabilityRail {...props} />;
  const items = contentItems(widget, "cards_grid", "cards", "items").filter((item) =>
    Boolean(itemText(item, "title", "label", "description", "value"))
  );
  if (!hasHeading(widget) && items.length === 0) return null;
  const Grid =
    preset === "aboutReasons" && presentation.motion !== "none" ? AboutAccentGrid : "div";
  const cards = items.map((item, index) => (
    <AboutCard
      buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(item, index))}
      item={item}
      bootstrap={bootstrap}
      key={`${configText(itemObject(item), "id") || itemText(item, "title")}-${index}`}
      language={language}
      mediaById={mediaById}
      preset={preset}
    />
  ));
  return (
    <AboutWidgetFrame
      className={`about-cards about-cards--${preset}`}
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <AboutHeading widget={widget} />
      <Grid className="about-card-grid" role="list">
        {cards.map((card, index) => (
          <div key={`${widget.id}-card-${index}`} role="listitem">
            {card}
          </div>
        ))}
      </Grid>
      {preset !== "aboutResults" ? <WidgetActions {...props} /> : null}
    </AboutWidgetFrame>
  );
}

function AboutTimelineWidget(props: Readonly<WidgetBlockProps>) {
  const { editorPreview, language, mediaById, widget } = props;
  const presentation = aboutPresentation(widget);
  const steps = contentItems(widget, "steps", "items").filter((item) =>
    Boolean(itemText(item, "title", "label", "description"))
  );
  if (!hasHeading(widget) && steps.length === 0) return null;
  const items = buildAboutTimelineItems({ language, mediaById, steps, widgetId: widget.id });
  return (
    <AboutWidgetFrame
      className="about-origin-stage"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <AboutOriginTimelineIsland
        ariaLabel={language === "ar" ? "مراحل تطور الفكرة" : "Origin milestones"}
        direction={language === "ar" ? "rtl" : "ltr"}
        editorPreview={editorPreview}
        heading={<AboutHeading widget={widget} />}
        intensity={presentation.intensity}
        items={items}
        sectionMotion={presentation.motion}
        widgetId={widget.id}
      />
    </AboutWidgetFrame>
  );
}

function AboutStoryWidget(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  const bullets = contentItems(widget, "bullets");
  const steps = contentItems(widget, "steps");
  if (!hasHeading(widget) && bullets.length === 0 && steps.length === 0) return null;
  return (
    <AboutWidgetFrame className="about-story" headingId={`${widget.id}-heading`} widget={widget}>
      <div className="about-story__copy">
        <AboutHeading widget={widget} />
        {bullets.length ? (
          <ul className="about-story__bullets">
            {bullets.map((item, index) => {
              const label = typeof item === "string" ? item : itemText(item, "label", "title");
              return label ? (
                <li key={`${configText(itemObject(item), "id") || index}`}>
                  <WidgetSymbol item={item} language={props.language} mediaById={props.mediaById} />
                  <FormattedManagedText text={label} />
                </li>
              ) : null;
            })}
          </ul>
        ) : null}
      </div>
      {steps.length ? (
        <ol className="about-story__steps">
          {steps.map((step, index) => (
            <li key={`${configText(itemObject(step), "id") || index}`}>
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <div>
                {itemText(step, "label", "title") ? (
                  <h3>{itemText(step, "label", "title")}</h3>
                ) : null}
                {itemText(step, "description") ? (
                  <FormattedManagedText text={itemText(step, "description")} />
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </AboutWidgetFrame>
  );
}

function AboutBrandsWidget(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  const logos = contentItems(widget, "logos", "items").filter((item) =>
    Boolean(itemText(item, "label", "name", "title") || configText(itemObject(item), "mediaId"))
  );
  const examples = contentItems(widget, "workspaceExamples");
  if (!hasHeading(widget) && logos.length === 0 && !examples.length) return null;
  const marqueeLogos: LogoMarqueeItem[] = logos.map((logo, index) => {
    const object = itemObject(logo);
    const label = itemText(logo, "label", "name", "title");
    return {
      hideLabel: widget.config.showLogoLabels === false || !label,
      iconKey: configText(object, "iconKey"),
      key: configText(object, "id") || `${label}-${index}`,
      label,
      mediaId: configText(object, "mediaId", "imageMediaId"),
      tone: configText(object, "tone")
    };
  });
  return (
    <AboutWidgetFrame className="about-brands" headingId={`${widget.id}-heading`} widget={widget}>
      <AboutHeading widget={widget} />
      {logos.length ? (
        <div className="about-brands__marquee">
          <LogoMarquee
            language={language}
            logoGap={
              typeof widget.config.logoGap === "number"
                ? Math.min(160, Math.max(12, widget.config.logoGap))
                : 56
            }
            logos={marqueeLogos}
            mediaById={mediaById}
            metrics={[]}
            metricsLabel={language === "ar" ? "مؤشرات المؤسسات" : "Organization metrics"}
          />
        </div>
      ) : examples.length ? null : (
        <p className="about-brands__empty" role="status">
          <Images aria-hidden="true" size={26} />
          {language === "ar"
            ? "شعارات العملاء بانتظار الاعتماد والإضافة من مكتبة الوسائط."
            : "Customer logos are pending approval and Media Library selection."}
        </p>
      )}
      <WorkspaceExamples items={examples} />
    </AboutWidgetFrame>
  );
}

function AboutCtaWidget(props: Readonly<WidgetBlockProps>) {
  const { widget, language, mediaById } = props;
  const badges = contentItems(widget, "badges", "benefits");
  // Only badge rows have validated image references. Legacy benefits keep their gallery icons.
  const supportsImages =
    badges === widget.content.badges || badges === widget.fallbackContent.badges;
  if (!hasHeading(widget)) return null;
  return (
    <AboutWidgetFrame className="about-cta" headingId={`${widget.id}-heading`} widget={widget}>
      <div className="about-cta__copy">
        <AboutHeading widget={widget} />
      </div>
      <div className="about-cta__actions">
        <WidgetActions {...props} />
        {badges.length ? (
          <ul>
            {badges.map((badge, index) => {
              const label = typeof badge === "string" ? badge : itemText(badge, "label", "title");
              const item = itemObject(badge);
              const image = selectPublicMedia(mediaById, {
                mediaId: supportsImages ? configText(item, "iconMediaId") : "",
                language,
                usage: "decorative",
                required: false
              });
              return label ? (
                <li key={configText(item, "id") || index}>
                  {image ? (
                    <span
                      aria-hidden="true"
                      className="feature-category-icon"
                      style={{ inlineSize: 19, blockSize: 19, marginInlineEnd: 0 }}
                    >
                      <CmsMedia media={image} sizes="19px" />
                    </span>
                  ) : (
                    <BlockIcon iconKey={configText(item, "iconKey") || "check"} size={19} />
                  )}
                  <span>{label}</span>
                </li>
              ) : null;
            })}
          </ul>
        ) : null}
      </div>
    </AboutWidgetFrame>
  );
}

export function AboutWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: AboutCapablePublicWidgetPresentation }>) {
  switch (presentation.widgetKey) {
    case "inner_hero":
      return <AboutHeroWidget {...props} />;
    case "cards_grid":
      return <AboutCardsWidget {...props} />;
    case "how_it_works":
      return <AboutTimelineWidget {...props} />;
    case "rich_text":
      return <AboutStoryWidget {...props} />;
    case "logo_grid":
      return <AboutBrandsWidget {...props} />;
    case "cta_banner":
      return <AboutCtaWidget {...props} />;
    default:
      return assertNeverAboutWidget(presentation);
  }
}

function assertNeverAboutWidget(presentation: never): never {
  throw new Error(`Unhandled About widget presentation: ${String(presentation)}`);
}
