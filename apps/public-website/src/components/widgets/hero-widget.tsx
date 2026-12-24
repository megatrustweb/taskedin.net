import {
  configText,
  contentObject,
  contentText,
  focusedPresentation,
  hasHeading,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  WidgetActions
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";
import { HeroHeading } from "./hero-heading";
import { DeviceHeroExtras } from "./inline-benefits";
import { HeroBackdrop, HeroDeviceStage, nativeHeroLayers } from "./hero-visual";
import { HeroMotionScope } from "../interaction/hero-motion-scope.client";
import { isLeadingPublicWidget } from "../ui/public-image-preload";

export function HeroWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, mediaById, widget } = props;
  const desktopMediaId = configText(widget.config, "desktopMediaId", "mediaId");
  const mobileMediaId = configText(widget.config, "mobileMediaId");
  const visual = contentObject(widget, "visual");
  const presentation = focusedPresentation(widget);
  const description = contentText(widget, "description", "subtitle");
  const eyebrow = contentText(widget, "eyebrow", "kicker");
  const title = contentText(widget, "title", "heading");
  const visualAlt = configText(visual, "alt");
  if (!hasHeading(widget) && !hasSafeWidgetAction({ bootstrap, language, widget })) return null;
  const layers = nativeHeroLayers(widget.sectionBackground?.decorations);
  const frame =
    layers && widget.sectionBackground?.decorations
      ? { ...widget, sectionBackground: { fill: widget.sectionBackground.fill } }
      : widget;

  return (
    <HomeWidgetFrame
      className="home-hero"
      headingId={`${widget.id}-heading`}
      widget={frame}
      width="full"
    >
      <HeroMotionScope
        intensity={presentation.intensity}
        language={language}
        sectionMotion={presentation.motion}
      >
        {layers && (
          <HeroBackdrop
            intensity={presentation.intensity}
            layers={layers}
            sectionMotion={presentation.motion}
          />
        )}
        <div className="home-hero__copy">
          <HeroHeading
            description={description}
            eyebrow={eyebrow}
            headingId={`${widget.id}-heading`}
            intensity={presentation.intensity}
            sectionMotion={presentation.motion}
            title={title}
          />
          <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
          <DeviceHeroExtras {...props} />
        </div>
        <div className="home-hero__media">
          <HeroDeviceStage
            alt={visualAlt}
            desktopMediaId={desktopMediaId}
            language={language}
            lead={isLeadingPublicWidget(props)}
            mediaById={mediaById}
            mobileMediaId={mobileMediaId}
          />
        </div>
      </HeroMotionScope>
    </HomeWidgetFrame>
  );
}
