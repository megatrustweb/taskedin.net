import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { MediaPicker } from "../../../../components/media/media-picker";
import { CompositionMediaContext } from "../../composition-editor/composition-media";
import type { WidgetEditorValue } from "../types";
import { ConfiguredMedia } from "./configured-media";

const picker = vi.hoisted(() =>
  vi.fn<(props: ComponentProps<typeof MediaPicker>) => null>(() => null)
);
vi.mock("../../../../components/media/media-picker", () => ({ MediaPicker: picker }));

describe("index hero media", () => {
  it.each([
    ["homeHeroV2", "desktopMediaId", "mediaId"],
    ["onboardingHero", "mediaId", "backgroundMediaId"],
    ["contactHero", "mediaId", "backgroundMediaId"],
    ["storeDownload", "mediaId", "imageMediaId"]
  ])(
    "updates the visible %s artwork without leaving a hidden fallback",
    (preset, fieldKey, alias) => {
      const value: WidgetEditorValue = {
        contentAr: {},
        contentEn: {},
        status: "ACTIVE",
        config: { presentation: { preset }, [alias]: "existing" }
      };
      const onChange = vi.fn();
      renderToStaticMarkup(
        <ConfiguredMedia value={value} onChange={onChange} fieldKey={fieldKey} label="Image" />
      );
      const selection = picker.mock.calls.at(-1)![0];
      expect(selection.value).toBe("existing");
      selection.onChange?.("updated");
      expect(onChange).toHaveBeenCalledWith({
        ...value,
        config: { ...value.config, [alias]: "updated" }
      });
      selection.onChange?.("");
      expect(onChange).toHaveBeenLastCalledWith({ ...value, config: { presentation: { preset } } });
    }
  );

  it("limits the company profile to document categories intended for PDF downloads", () => {
    const value: WidgetEditorValue = {
      contentAr: {},
      contentEn: {},
      status: "ACTIVE",
      config: { pdfMediaId: "profile" }
    };
    renderToStaticMarkup(
      <ConfiguredMedia fieldKey="pdfMediaId" label="PDF" value={value} onChange={vi.fn()} />
    );
    expect(picker.mock.calls.at(-1)![0]).toMatchObject({
      allowedCategories: ["PDF", "COMPANY_PROFILE"],
      value: "profile"
    });
  });

  it.each(["featuresIndexHero", "blogsIndexHero"])(
    "previews a selected image for %s without leaking private fields",
    (preset) => {
      const value: WidgetEditorValue = {
        contentAr: { title: "عنوان" },
        contentEn: { title: "Title" },
        status: "ACTIVE",
        config: { presentation: { preset }, mediaId: "image", backgroundMediaId: "background" }
      };
      const onChange = vi.fn();
      const previewImage = vi.fn();
      renderToStaticMarkup(
        <CompositionMediaContext.Provider value={{ media: [], previewImage }}>
          <ConfiguredMedia value={value} onChange={onChange} fieldKey="mediaId" label="Image" />
        </CompositionMediaContext.Provider>
      );
      const selection = picker.mock.calls.at(-1)![0];
      const blog = preset === "blogsIndexHero";
      expect(selection.value).toBe(blog ? "background" : "image");
      selection.onSelectMedia?.({
        id: "new-image",
        fileType: "IMAGE",
        fileName: "private-name.png",
        fileSize: 32,
        createdAt: "",
        updatedAt: "",
        category: "IMAGE",
        storageKey: "internal",
        storageProvider: "private",
        mimeType: "image/png",
        publicUrl: "/uploads/selected.png"
      });
      expect(previewImage).toHaveBeenCalledWith({
        id: "new-image",
        url: "/uploads/selected.png",
        mimeType: "image/png",
        altTextAr: "",
        altTextEn: "",
        variants: []
      });
      selection.onChange?.("new-image");
      expect(onChange).toHaveBeenCalledWith({
        ...value,
        config: { ...value.config, [blog ? "backgroundMediaId" : "mediaId"]: "new-image" }
      });
      expect(value.config.mediaId).toBe("image");
      expect(value.config.backgroundMediaId).toBe("background");
    }
  );
});
