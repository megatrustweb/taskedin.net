import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocalizedField } from "../../components/localized-field";
import { SortableItemCards } from "../../components/widgets/sortable-item-cards";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { captureHistoryTarget, restoreHistoryTarget } from "./history-target";
import { captureHistorySelection, restoreHistorySelection } from "./history-target-caret";

afterEach(() => vi.unstubAllGlobals());

describe("Visual editor history targets", () => {
  it.each(["en", "ar"] as const)(
    "identifies the active %s field in a collapsed card by item ID",
    (language) => {
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={language}>
          <SortableItemCards items={[{ id: "first" }, { id: "second" }]} commit={vi.fn()}>
            {({ id }) => (
              <LocalizedField
                id={id}
                kind="formattedText"
                label="Description"
                language={language}
                onChange={vi.fn()}
                value={{ ar: "", en: "" }}
              />
            )}
          </SortableItemCards>
        </AdminI18nTestProvider>
      );
      const cards = markup.split('data-history-item="').slice(1);
      expect(cards).toHaveLength(2);
      expect(cards[0].split('"')[0]).not.toBe(cards[1].split('"')[0]);
      const card = cards[1];
      expect(card).toContain('aria-expanded="false"');
      expect(card).toContain("hidden=");
      expect(card).toContain('data-history-language="' + language + '"');
      expect(card).toContain('id="second-' + language + '"');
    }
  );

  it("ignores events from other editors and never falls back to a different inspector", async () => {
    const root = {
      contains: () => false,
      querySelector: vi.fn().mockReturnValue(null)
    } as unknown as HTMLElement;
    expect(captureHistoryTarget(root, {} as Element)).toEqual({});
    await expect(restoreHistoryTarget(root, { inspector: true, id: "title" })).resolves.toBe(false);
    expect(root.querySelector).toHaveBeenCalledOnce();
  });

  it("does not reuse a path once an explicitly identified field disappears", async () => {
    vi.stubGlobal("CSS", { escape: (value: string) => value });
    const root = {
      isConnected: true,
      querySelector: vi.fn().mockReturnValue(null),
      get children() {
        throw Error("Unexpected path fallback");
      }
    } as unknown as HTMLElement;
    await expect(restoreHistoryTarget(root, { id: "removed", path: [0] })).resolves.toBe(false);
  });

  it("restores the direction and viewport of a selection without retaining text or DOM nodes", () => {
    class TextField {
      type = "textarea";
      value = "example";
      selectionStart = 1;
      selectionEnd = 4;
      selectionDirection = "backward";
      scrollTop = 125;
      scrollLeft = 0;
      setSelectionRange = vi.fn();
    }
    vi.stubGlobal("HTMLTextAreaElement", TextField);
    const original = new TextField();
    const selection = captureHistorySelection(original as unknown as HTMLElement);
    expect(selection).toEqual({
      kind: "plain",
      start: 1,
      end: 4,
      direction: "backward",
      scrollTop: 125,
      scrollLeft: 0
    });
    const field = new TextField();
    field.scrollTop = 0;
    restoreHistorySelection(field as unknown as HTMLElement, structuredClone(selection));
    expect(field.setSelectionRange).toHaveBeenCalledWith(1, 4, "backward");
    expect(field.scrollTop).toBe(125);
  });

  it("skips inputs that do not support text selection", () => {
    class Slider {
      type = "range";
      selectionStart = null;
      selectionEnd = null;
      setSelectionRange = vi.fn();
    }
    vi.stubGlobal("HTMLTextAreaElement", class {});
    vi.stubGlobal("HTMLInputElement", Slider);
    const slider = new Slider();
    const element = slider as unknown as HTMLElement;
    expect(captureHistorySelection(element)).toBeUndefined();
    restoreHistorySelection(element, {
      kind: "plain",
      start: 1,
      end: 4,
      direction: "none",
      scrollTop: 0,
      scrollLeft: 0
    });
    expect(slider.setSelectionRange).not.toHaveBeenCalled();
  });
});
