import { describe, expect, it, vi } from "vitest";

import { createPopupSchedule, currentPopup, scrollProgress } from "./popup-schedule";

const timed = (id: string, delayMs: number) => ({ id, delayMs });
const scroll = (id: string, percent: number) => ({
  id,
  delayMs: 0,
  trigger: { type: "SCROLL" as const, percent }
});
type Campaign = ReturnType<typeof timed> | ReturnType<typeof scroll>;

function scenario(campaigns: Campaign[], suppressed = new Set<string>()) {
  const prepare = vi.fn(async (campaign: Campaign) => campaign.id);
  const show = vi.fn<(campaign: Campaign, prepared: string) => void>();
  const whenClear = vi.fn((open: () => void) => {
    open();
    return () => {};
  });
  const schedule = createPopupSchedule({
    campaigns,
    prepare,
    show,
    isSuppressed: (campaign) => suppressed.has(campaign.id),
    whenClear
  });
  const opened = () => show.mock.calls.map(([, label]) => label);
  return { prepare, show, whenClear, opened, ...schedule };
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("popup schedule", () => {
  it("refreshes media and revoked destinations without changing the timer or revision", () => {
    const active = { id: "offer", publicRevision: 2 };
    const initial = { ...active, cta: "/pricing", media: "/first.webp" };
    const refreshed = { ...active, cta: null, media: "/second.webp" };
    expect(currentPopup([initial], active)).toBe(initial);
    expect(currentPopup([refreshed], active)).toBe(refreshed);
    expect(currentPopup([{ ...refreshed, publicRevision: 3 }], active)).toBeUndefined();
    expect(currentPopup([], active)).toBeUndefined();
  });

  it("consumes equal timers together, so closing a winner cannot reopen the other candidate", async () => {
    const page = scenario([timed("winner", 5000), timed("other", 5000), timed("next", 5100)]);
    page.advance("DELAY", 4500);
    page.advance("DELAY", 5000);
    await settle();
    expect(page.opened()).toEqual(["winner"]);
    page.advance("DELAY", 5000);
    page.advance("DELAY", 5100);
    await settle();
    expect(page.opened()).toEqual(["winner", "next"]);
  });

  it("warms near each deadline, replaces the previous dialog and consumes each trigger once", async () => {
    const page = scenario([timed("second", 10000), timed("first", 5000)]);
    expect(page.advance("DELAY", 0)).toBe(3500);
    expect(page.prepare).not.toHaveBeenCalled();
    expect(page.advance("DELAY", 3500)).toBe(5000);
    expect(page.prepare).toHaveBeenCalledOnce();
    expect(page.opened()).toEqual([]);
    expect(page.advance("DELAY", 5000)).toBe(8500);
    await settle();
    expect(page.opened()).toEqual(["first"]);
    page.advance("DELAY", 8900);
    expect(page.advance("DELAY", 10000)).toBeUndefined();
    await settle();
    page.advance("DELAY", 10100);
    expect(page.prepare).toHaveBeenCalledTimes(2);
    expect(page.opened()).toEqual(["first", "second"]);
    expect(page.hasScroll).toBe(false);
  });

  it("skips intermediate scroll events and uses the API order to break equal-threshold ties", async () => {
    const page = scenario([scroll("half", 50), scroll("winner", 90), scroll("other", 90)]);
    page.advance("SCROLL", 8);
    expect(page.prepare).not.toHaveBeenCalled();
    page.advance("SCROLL", 99);
    await settle();
    page.advance("SCROLL", 0);
    page.advance("SCROLL", 100);
    await settle();
    expect(page.opened()).toEqual(["winner"]);
    expect(page.prepare).toHaveBeenCalledOnce();
  });

  it("preloads only close to the scroll point and rechecks dismissals on open", async () => {
    const suppressed = new Set(["hidden"]);
    const page = scenario(
      [scroll("hidden", 50), scroll("later", 50), scroll("next", 50)],
      suppressed
    );
    page.advance("SCROLL", 44);
    expect(page.prepare).not.toHaveBeenCalled();
    page.advance("SCROLL", 45);
    page.advance("SCROLL", 46);
    expect(page.prepare).toHaveBeenCalledExactlyOnceWith(scroll("later", 50));
    suppressed.add("later");
    page.advance("SCROLL", 50);
    await settle();
    expect(page.opened()).toEqual(["next"]);
  });

  it("never reopens an overdue timer after a later scroll trigger wins an import race", async () => {
    const page = scenario([timed("slow", 5), timed("skipped", 1), scroll("latest", 90)]);
    let resolve!: (value: string) => void;
    page.prepare.mockImplementationOnce(
      () =>
        new Promise<string>((done) => {
          resolve = done;
        })
    );
    page.advance("DELAY", 10);
    page.advance("SCROLL", 95);
    await settle();
    resolve("slow");
    await settle();
    expect(page.opened()).toEqual(["latest"]);
    expect(page.prepare).toHaveBeenCalledTimes(2);
  });

  it("replaces a delayed opening while another overlay is blocking and cancels on navigation", async () => {
    const page = scenario([timed("one", 1200), timed("two", 6000)]);
    const cancel = vi.fn();
    page.whenClear.mockImplementation(() => cancel);
    page.advance("DELAY", 1200);
    await settle();
    page.advance("DELAY", 6000);
    await settle();
    expect(cancel).toHaveBeenCalledOnce();
    page.whenClear.mock.calls[0]?.[0]();
    expect(page.opened()).toEqual([]);
    page.dispose();
    expect(cancel).toHaveBeenCalledTimes(2);
    page.whenClear.mock.calls[1]?.[0]();
    expect(page.opened()).toEqual([]);
  });

  it("checks explicit suppression again after waiting for the form to lose focus", async () => {
    const suppressed = new Set<string>();
    const page = scenario([timed("one", 0)], suppressed);
    page.whenClear.mockImplementation(() => () => {});
    page.advance("DELAY", 0);
    await settle();
    suppressed.add("one");
    page.whenClear.mock.calls[0]?.[0]();
    expect(page.opened()).toEqual([]);
  });

  it("recovers a failed speculative load once and leaves the page alone on a permanent error", async () => {
    const page = scenario([timed("first", 1000), timed("second", 5000)]);
    page.prepare.mockRejectedValueOnce(new Error("offline"));
    page.advance("DELAY", 0);
    page.advance("DELAY", 1000);
    await settle();
    expect(page.opened()).toEqual(["first"]);
    page.prepare.mockRejectedValue(new Error("offline"));
    page.advance("DELAY", 3500);
    page.advance("DELAY", 5000);
    await settle();
    expect(page.opened()).toEqual(["first"]);
    expect(page.prepare).toHaveBeenCalledTimes(4);
  });

  it("has no scroll trigger on a short page and accepts fractional offsets at the end", () => {
    expect(scrollProgress(0, 400, 620)).toBe(0);
    expect(scrollProgress(-1, 1400, 600)).toBe(0);
    expect(scrollProgress(400, 1400, 600)).toBe(50);
    expect(scrollProgress(799.5, 1400, 600)).toBe(100);
  });
});
