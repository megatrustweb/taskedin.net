import { articleRowSize } from "@taskedin/shared-types-validation/public-media-values";
import { asArray, asObject, stringFrom } from "../../../lib/i18n";
import { resolvePublicMediaUrl, selectPublicMedia } from "../../../lib/public-media";
import type { JsonObject } from "../../../lib/types";
import type { WidgetBlockProps } from "../widget-types";
import { ArticleMedia } from "./article-media";

type Props = Pick<WidgetBlockProps, "language" | "mediaById"> & { item: JsonObject };

function selectAsset({ item, language, mediaById }: Readonly<Props>) {
  const mediaId = stringFrom(item.mediaId);
  const caption = stringFrom(item.caption).trim();
  const alt = stringFrom(item.alt).trim();
  const source = mediaById.get(mediaId);
  if (source && (source.mimeType === "video/mp4" || source.mimeType === "video/webm")) {
    const src = resolvePublicMediaUrl(source.url);
    if (!src) return null;
    const label =
      alt ||
      caption ||
      (language === "ar" ? source.altTextAr : source.altTextEn) ||
      (language === "ar" ? "فيديو توضيحي" : "Illustration video");
    return { type: "video" as const, caption, src, label, mediaId };
  }
  const media = selectPublicMedia(mediaById, {
    language,
    mediaId,
    required: false,
    usage: "meaningful",
    fallbackAlt: caption
  });
  if (media?.status !== "ready") return null;
  return {
    type: "image" as const,
    caption,
    media: { ...media, alt: alt || media.alt, caption: undefined },
    mediaId
  };
}

export function ArticleMediaRow({ item, language, mediaById }: Readonly<Props>) {
  const assets = [
    item,
    ...asArray(item.companions)
      .slice(0, articleRowSize - 1)
      .map(asObject)
  ]
    .map((entry) => selectAsset({ item: entry, language, mediaById }))
    .filter((asset) => asset !== null);
  if (!assets.length) return null;
  return (
    <div className="article-media-row" data-columns={assets.length}>
      {assets.map((asset, index) => (
        <figure key={asset.mediaId + "-" + index} data-article-reveal="">
          {asset.type === "video" ? (
            <video
              controls
              playsInline
              preload="none"
              aria-label={asset.label}
              src={asset.src}
              data-media-id={asset.mediaId}
            >
              <a href={asset.src}>{asset.label}</a>
            </video>
          ) : (
            <div data-article-media="">
              <ArticleMedia media={asset.media} columns={assets.length} />
            </div>
          )}
          {asset.caption && <figcaption>{asset.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}
