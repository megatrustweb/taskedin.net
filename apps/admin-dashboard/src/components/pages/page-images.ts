import { defaultPageArtworkFileName as defaultLogo } from "@taskedin/shared-types-validation";
import { useContext, useState } from "react";
import { PageMediaContext } from "../shell/branding-context";
import type { MediaFile } from "../../lib/types";
import type { PageFormValue } from "./page-form-values";

// Resolve against the active media library. Database IDs vary between environments.
export function pageImages(
  form: PageFormValue,
  library: readonly MediaFile[],
  selection?: MediaFile
) {
  const logo = library.find(
    (item) =>
      ["LOGO", "OG_IMAGE", "IMAGE"].includes(item.category) &&
      item.mimeType.startsWith("image/") &&
      (item.fileName === defaultLogo || item.storageKey?.endsWith("/" + defaultLogo))
  );
  const pageId = form.seo.imageMediaId || logo?.id;
  const sharingId = form.openGraph.imageMediaId || logo?.id;
  const selectedImage =
    selection && selection.id === pageId ? selection : library.find((item) => item.id === pageId);
  const displayForm = {
    ...form,
    seo: pageId ? { ...form.seo, imageMediaId: pageId } : form.seo,
    openGraph: sharingId ? { ...form.openGraph, imageMediaId: sharingId } : form.openGraph
  };
  return { selectedImage, displayForm };
}

export function usePageImages(form: PageFormValue) {
  const [selection, selectImage] = useState<MediaFile>();
  const library = useContext(PageMediaContext);
  return { ...pageImages(form, library, selection), selectImage };
}
