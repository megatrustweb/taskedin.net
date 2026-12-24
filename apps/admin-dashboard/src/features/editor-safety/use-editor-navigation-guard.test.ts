import { describe, expect, it, vi } from "vitest";

import type { AdminNavigationIntent } from "../../components/shell/admin-route-progress-core";
import {
  canInterceptEditorNavigation,
  createEditorNavigationPermit,
  createEditorNavigationQueue,
  dispatchEditorAuthNavigationBypass,
  editorAuthNavigationBypassEvent,
  resolveGuardedAdminHref,
  shouldBlockEditorUnload
} from "./use-editor-navigation-guard";
import { isEditorReloadShortcut } from "./editor-navigation-guard-core";

const intent: AdminNavigationIntent = {
  altKey: false,
  button: 0,
  ctrlKey: false,
  currentHref: "/pages/page-1",
  destinationHref: "/pages",
  download: false,
  metaKey: false,
  origin: "http://localhost:3001",
  shiftKey: false,
  target: null
};

describe("editor navigation classification", () => {
  it("guards an ordinary same-origin Admin destination", () => {
    expect(resolveGuardedAdminHref(intent)).toBe("/pages");
  });

  it("ignores same URL, hash-only, modified, download, new-window, and external links", () => {
    expect(resolveGuardedAdminHref({ ...intent, destinationHref: "/pages/page-1" })).toBeNull();
    expect(resolveGuardedAdminHref({ ...intent, destinationHref: "/pages/page-1#seo" })).toBeNull();
    expect(resolveGuardedAdminHref({ ...intent, ctrlKey: true })).toBeNull();
    expect(resolveGuardedAdminHref({ ...intent, download: true })).toBeNull();
    expect(resolveGuardedAdminHref({ ...intent, target: "_blank" })).toBeNull();
    expect(
      resolveGuardedAdminHref({ ...intent, destinationHref: "https://taskedin.com" })
    ).toBeNull();
  });

  it("uses custom history handling only for safe interceptable Navigation API events", () => {
    expect(
      canInterceptEditorNavigation({
        canIntercept: true,
        currentHref: "http://localhost:3001/pages/page-1",
        destinationHref: "http://localhost:3001/pages",
        hashChange: false,
        origin: "http://localhost:3001"
      })
    ).toBe(true);
    expect(
      canInterceptEditorNavigation({
        canIntercept: false,
        currentHref: "http://localhost:3001/pages/page-1",
        destinationHref: "http://localhost:3001/pages",
        hashChange: false,
        origin: "http://localhost:3001"
      })
    ).toBe(false);
  });
});

describe("editor navigation state", () => {
  it("consumes a one-use permit exactly once", () => {
    const permit = createEditorNavigationPermit();
    permit.grant();

    expect(permit.consume()).toBe(true);
    expect(permit.consume()).toBe(false);
  });

  it("retains the first of two rapid pending destinations", () => {
    const queue = createEditorNavigationQueue();
    const first = { action: vi.fn(), destinationHref: "/pages" };
    const second = { action: vi.fn(), destinationHref: "/dashboard" };

    expect(queue.request(first)).toBe(true);
    expect(queue.request(second)).toBe(false);
    expect(queue.peek()).toBe(first);
    expect(queue.take()).toBe(first);
    expect(queue.peek()).toBeNull();
  });

  it("blocks unload only while dirty and without a permit or auth bypass", () => {
    expect(shouldBlockEditorUnload({ authBypass: false, dirty: true, permitted: false })).toBe(
      true
    );
    expect(shouldBlockEditorUnload({ authBypass: false, dirty: false, permitted: false })).toBe(
      false
    );
    expect(shouldBlockEditorUnload({ authBypass: false, dirty: true, permitted: true })).toBe(
      false
    );
    expect(shouldBlockEditorUnload({ authBypass: true, dirty: true, permitted: false })).toBe(
      false
    );
  });

  it("recognizes reload in either keyboard layout without hijacking text input", () => {
    const key = {
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      key: "r",
      code: "KeyR",
      isComposing: false
    };
    expect(isEditorReloadShortcut(key)).toBe(false);
    expect(isEditorReloadShortcut({ ...key, ctrlKey: true, key: "ق" })).toBe(true);
    expect(isEditorReloadShortcut({ ...key, metaKey: true })).toBe(true);
    expect(isEditorReloadShortcut({ ...key, key: "F5" })).toBe(true);
    expect(isEditorReloadShortcut({ ...key, altKey: true, ctrlKey: true })).toBe(false);
    expect(isEditorReloadShortcut({ ...key, isComposing: true, metaKey: true })).toBe(false);
  });

  it("publishes the authentication bypass", () => {
    const target = new EventTarget();
    const listener = vi.fn();
    target.addEventListener(editorAuthNavigationBypassEvent, listener);
    dispatchEditorAuthNavigationBypass(target);
    expect(listener).toHaveBeenCalledOnce();
  });
});
