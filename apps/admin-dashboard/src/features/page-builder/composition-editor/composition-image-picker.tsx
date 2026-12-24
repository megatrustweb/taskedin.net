import { useContext } from "react";
import { MediaPicker } from "../../../components/media/media-picker";
import { useLocalizedImage } from "./localized-image-control";
import {
  sectionImageCategories,
  compositionPreviewImage,
  compositionPreviewMedia,
  CompositionMediaContext
} from "./composition-media";

const galleryCategories = [...sectionImageCategories, "VIDEO"] as const;

export function CompositionImagePicker(
  props: Readonly<{
    label: string;
    mediaPath: readonly string[];
    recommendedSize?: string;
    allowVideo?: boolean;
    value: string;
    onChange: (mediaId: string) => void;
  }>
) {
  const { previewImage } = useContext(CompositionMediaContext);
  const image = useLocalizedImage(props.label, props.mediaPath, props.value, props.onChange);
  return (
    <MediaPicker
      label={props.label}
      recommendedSize={props.recommendedSize}
      {...image}
      allowedCategories={props.allowVideo ? galleryCategories : sectionImageCategories}
      onSelectMedia={(item) => {
        const image =
          props.allowVideo && item.fileType === "VIDEO"
            ? compositionPreviewMedia(item)
            : compositionPreviewImage(item, sectionImageCategories);
        if (image) previewImage(image);
      }}
    />
  );
}
