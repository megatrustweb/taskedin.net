import { selectPublicMedia } from "../../lib/public-media";
import { BlockIcon } from "../ui/block-icon";
import { CmsMedia } from "../ui/cms-media";
import type { WidgetBlockProps } from "./widget-types";

export function FeatureCategoryIcon({
  iconKey,
  iconMediaId,
  language,
  mediaById
}: Readonly<
  Pick<WidgetBlockProps, "language" | "mediaById"> & {
    iconKey: string;
    iconMediaId: string;
  }
>) {
  const media = selectPublicMedia(mediaById, {
    mediaId: iconMediaId,
    language,
    usage: "decorative",
    required: false
  });
  return (
    <span className="feature-category-icon" aria-hidden="true">
      {media ? <CmsMedia media={media} sizes="22px" /> : <BlockIcon iconKey={iconKey} size={22} />}
    </span>
  );
}
