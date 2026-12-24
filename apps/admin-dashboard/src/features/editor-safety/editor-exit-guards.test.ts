import { afterEach, describe, expect, it, vi } from "vitest";
import { installEditorExitGuards, type EditorExitGuardRefs } from "./editor-exit-guards";
import {
  createEditorNavigationPermit,
  type PendingEditorNavigation
} from "./editor-navigation-guard-core";

function mountGuards(navigation?: EventTarget) {
  const host = Object.assign(new EventTarget(), {
    navigation,
    location: { href: "https://admin.example/pages/1", reload: vi.fn() },
    history: { go: vi.fn() }
  });
  vi.stubGlobal("window", host);
  const enqueue = vi.fn<(pending: PendingEditorNavigation) => boolean>(() => true);
  const refs: EditorExitGuardRefs = {
    approvedRef: { current: false },
    approveNavigation: vi.fn(),
    authBypassRef: { current: false },
    dirtyRef: { current: true },
    enqueue,
    keepEditing: vi.fn(),
    nativePromptRef: { current: "Unsaved" },
    permitRef: { current: createEditorNavigationPermit() }
  };
  const dispose = installEditorExitGuards(refs);
  return { host, refs, enqueue, dispose };
}

afterEach(() => vi.unstubAllGlobals());

describe("Editor exit guards", () => {
  it("routes reload through the application dialog only when it can be cancelled", () => {
    const navigation = new EventTarget();
    const { host, refs, enqueue, dispose } = mountGuards(navigation);
    const reload = (cancelable: boolean) =>
      navigation.dispatchEvent(
        Object.assign(new Event("navigate", { cancelable }), {
          navigationType: "reload",
          destination: { url: host.location.href }
        })
      );
    expect(reload(false)).toBe(true);
    expect(enqueue).not.toHaveBeenCalled();
    expect(reload(true)).toBe(false);
    expect(host.location.reload).not.toHaveBeenCalled();
    refs.approvedRef.current = true;
    enqueue.mock.calls[0]?.[0].action();
    expect(host.location.reload).toHaveBeenCalledOnce();
    expect(reload(true)).toBe(true);
    expect(enqueue).toHaveBeenCalledOnce();
    dispose();
  });

  it("restores the current entry before asking to traverse on browsers without Navigation API", () => {
    const { host, enqueue, dispose } = mountGuards();
    const target = "https://admin.example/pages";
    host.location.href = target;
    host.dispatchEvent(new Event("popstate"));
    expect(host.history.go).toHaveBeenCalledWith(1);
    expect(enqueue).not.toHaveBeenCalled();
    host.location.href = "https://admin.example/pages/1";
    host.dispatchEvent(new Event("popstate"));
    expect(enqueue).toHaveBeenCalledOnce();
    const pending = enqueue.mock.calls[0]?.[0];
    expect(pending?.destinationHref).toBe(target);
    pending?.action();
    expect(host.history.go).toHaveBeenLastCalledWith(-1);
    dispose();
  });
});
