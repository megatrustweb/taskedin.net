import type { Locator } from "@playwright/test";

// A translucent action sits over a themed gradient. Sample the painted padding
// inside its border, away from label glyphs and rounded corners.
export async function paintedButtonSurface(action: Locator): Promise<string> {
  const bytes = await action.screenshot({ animations: "disabled", scale: "css" });
  return action.evaluate(async (_element, encoded) => {
    const pixels = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([pixels], { type: "image/png" }));
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context || bitmap.width < 24 || bitmap.height < 20) {
        throw new Error("Cannot measure the painted action surface");
      }
      context.drawImage(bitmap, 8, Math.floor(bitmap.height / 2), 1, 1, 0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      return "rgb(" + [red, green, blue].join(", ") + ")";
    } finally {
      bitmap.close();
    }
  }, bytes.toString("base64"));
}
