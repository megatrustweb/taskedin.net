import { describe, expect, it } from "vitest";
import { parsePreviewMessage, previewMessageTypes } from "./preview-messages";

describe("preview messages", () => {
  it("identifies measurements by frame width and rejects invalid geometry", () => {
    const expected = { origin: "https://public.taskedin.test", source: {} as Window };
    const data = {
      type: previewMessageTypes.height,
      viewportWidth: 390,
      height: 2600,
      widgets: [
        { id: "hero", height: 800, top: 0 },
        { id: "invalid", height: Infinity, top: 800 },
        { id: "unknown", height: 400, top: NaN }
      ]
    };
    const parse = (message: unknown) =>
      parsePreviewMessage({ ...expected, data: message }, expected);
    expect(parse(data)).toEqual({
      type: "height",
      height: 2600,
      viewportWidth: 390,
      layouts: { hero: { top: 0, height: 800 } }
    });
    expect(parse({ ...data, viewportWidth: -1 })).toBeNull();
    expect(parse({ ...data, height: NaN })).toBeNull();
  });

  it("keeps movement separate from drop and only accepts bounded messages from the paired frame", () => {
    const expected = { origin: "https://public.taskedin.test", source: {} as Window };
    const data = { type: previewMessageTypes.sort, activeId: "a", overId: "b" };
    const parse = (message: unknown) =>
      parsePreviewMessage({ ...expected, data: message }, expected);
    expect(parse(data)).toEqual({ type: "sort", activeId: "a", overId: "b" });
    expect(parse({ ...data, type: previewMessageTypes.reorder })?.type).toBe("reorder");
    expect(parse({ ...data, activeId: "" })).toBeNull();
    expect(parse({ ...data, overId: "x".repeat(129) })).toBeNull();
    expect(parsePreviewMessage({ ...expected, data, source: {} as Window }, expected)).toBeNull();
    expect(
      parsePreviewMessage({ ...expected, data, origin: "https://other.test" }, expected)
    ).toBeNull();
    expect(parse({ type: previewMessageTypes.wheelRelease, deltaY: Infinity })).toBeNull();
    expect(parse({ type: previewMessageTypes.wheelRelease, deltaY: -500 })).toEqual({
      type: "wheel-release",
      deltaY: -240
    });
  });

  it("accepts ready, error, select, and bounded height messages from the expected frame", () => {
    const frame = {} as Window;
    const expected = { origin: "https://public.taskedin.test", source: frame };

    expect(
      parsePreviewMessage(
        { data: { type: previewMessageTypes.ready }, origin: expected.origin, source: frame },
        expected
      )
    ).toEqual({ type: "ready" });
    expect(
      parsePreviewMessage(
        { data: { type: previewMessageTypes.error }, origin: expected.origin, source: frame },
        expected
      )
    ).toEqual({ type: "error" });
    expect(
      parsePreviewMessage(
        {
          data: { type: previewMessageTypes.select, widgetId: "section-1" },
          origin: expected.origin,
          source: frame
        },
        expected
      )
    ).toEqual({ sectionId: "section-1", type: "select" });
    expect(
      parsePreviewMessage(
        {
          data: {
            type: previewMessageTypes.height,
            height: 99999,
            widgets: [{ id: "section-1", height: 400, top: 20 }]
          },
          origin: expected.origin,
          source: frame
        },
        expected
      )
    ).toEqual({
      height: 50000,
      layouts: { "section-1": { height: 400, top: 20 } },
      type: "height"
    });
  });

  it("rejects messages from another source or origin", () => {
    const frame = {} as Window;
    const expected = { origin: "https://public.taskedin.test", source: frame };

    expect(
      parsePreviewMessage(
        { data: { type: previewMessageTypes.ready }, origin: "https://evil.test", source: frame },
        expected
      )
    ).toBeNull();
    expect(
      parsePreviewMessage(
        {
          data: { type: previewMessageTypes.ready },
          origin: expected.origin,
          source: {} as Window
        },
        expected
      )
    ).toBeNull();
  });
});
