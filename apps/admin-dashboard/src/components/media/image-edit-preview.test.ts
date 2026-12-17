import { describe, expect, it } from "vitest";
import { imageEditOperation, normalizedRotation, previewScaleFor } from "./image-edit-preview";

const workingSource = {
  url: "/uploads/illustration.png",
  width: 3200,
  height: 2101,
  renderWidth: 1600,
  renderHeight: 1051
};

describe("image preview coordinates", () => {
  it("maps both rotation directions to the same quarter turn", () => {
    expect(normalizedRotation(-90)).toBe(270);
    expect(normalizedRotation(630)).toBe(270);
    expect(previewScaleFor(workingSource, 0)).toEqual({ x: 2, y: 2101 / 1051 });
    expect(previewScaleFor(workingSource, -90)).toEqual({ x: 2101 / 1051, y: 2 });
  });

  it("clamps a rotated crop to the original pixels before resizing", () => {
    expect(
      imageEditOperation({
        workingSource,
        rotation: 90,
        flipHorizontal: true,
        flipVertical: false,
        cropPixels: { x: 1000, y: -1, width: 60, height: 800 },
        resize: { width: 200 }
      })
    ).toEqual({
      rotation: 90,
      flipHorizontal: true,
      flipVertical: false,
      cropX: 1999,
      cropY: 0,
      cropWidth: 102,
      cropHeight: 1600,
      resizeWidth: 200,
      resizeHeight: undefined
    });
  });

  it("keeps at least one pixel at the lower right edge", () => {
    expect(
      imageEditOperation({
        workingSource,
        rotation: 0,
        flipHorizontal: false,
        flipVertical: false,
        cropPixels: { x: 1600, y: 1051, width: 0, height: 0 },
        resize: {}
      })
    ).toMatchObject({ cropX: 3199, cropY: 2100, cropWidth: 1, cropHeight: 1 });
  });
});
