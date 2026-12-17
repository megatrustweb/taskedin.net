import { useContext } from "react";
import { MediaPicker } from "../../../components/media/media-picker";
import {
  sectionImageCategories,
  compositionPreviewImage,
  CompositionMediaContext
} from "./composition-media";

export function CompositionImagePicker(
  props: Readonly<{
    label: string;
    recommendedSize?: string;
    value: string;
    onChange: (mediaId: string) => void;
  }>
) {
  const { previewImage } = useContext(CompositionMediaContext);
  return (
    <MediaPicker
      {...props}
      allowedCategories={sectionImageCategories}
      onSelectMedia={(item) => {
        const image = compositionPreviewImage(item, sectionImageCategories);
        if (image) previewImage(image);
      }}
    />
  );
}
