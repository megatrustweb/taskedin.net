import { describe, expect, it, vi } from "vitest";

import {
  applyCustomCodePreviewCommand,
  hasPendingCustomCodePreview,
  initializeCustomCodePreviewStates,
  invalidateCustomCodePreview,
  reconcileCustomCodePreviewStates,
  type CustomCodePreviewState,
  type CustomCodePreviewStates
} from "./custom-code-preview-state";
import type { SectionEditorSubject, SectionEditorValue } from "./types";

function section(id: string, rendererKey = "custom_code"): SectionEditorSubject {
  return {
    id,
    ownerId: "page-1",
    blockDefinitionId: `block-${id}`,
    blockKey:
      rendererKey === "custom_code" ? "global.custom_code.sandboxed" : "standard.rich_text.default",
    blockNameAr: "قسم",
    blockNameEn: "Section",
    category: "content",
    rendererDefinitionId: `renderer-${id}`,
    rendererKey,
    contentAr: {},
    contentEn: {},
    config: {},
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };
}

function tokenFactory(...tokens: string[]) {
  let index = 0;
  return () => tokens[index++] ?? `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

describe("custom-code preview state", () => {
  it("keeps a distinct UUIDv4 for each run when the browser lacks randomUUID", () => {
    const getRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto);
    vi.stubGlobal("crypto", { getRandomValues });
    try {
      const initial = initializeCustomCodePreviewStates([section("custom")]);
      const next = applyCustomCodePreviewCommand(initial, "custom", "run");
      const format = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
      expect(initial.custom?.instanceToken).toMatch(format);
      expect(next.custom?.instanceToken).toMatch(format);
      expect(next.custom?.instanceToken).not.toBe(initial.custom?.instanceToken);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("waits for unsaved embeds and starts restored drafts with fresh, stopped runtimes", () => {
    const base = [section("body", "rich_text")];
    const draft = [...base, section("draft")];
    const pending = hasPendingCustomCodePreview;
    expect(pending(base, undefined)).toBe(false);
    expect(pending(draft, {})).toBe(true);
    const initial = initializeCustomCodePreviewStates(draft);
    expect(pending(draft, initial)).toBe(false);

    const running = applyCustomCodePreviewCommand(initial, "draft", "run");
    const removed = reconcileCustomCodePreviewStates(running, base);
    expect(pending(draft, removed)).toBe(true);
    const restored = reconcileCustomCodePreviewStates(removed, draft);
    expect(pending(draft, restored)).toBe(false);
    expect(restored.draft?.instanceToken).not.toBe(running.draft?.instanceToken);
    expect(restored.draft?.executeJavaScript).toBe(false);
  });

  it("initializes only custom-code Sections with JavaScript stopped", () => {
    const makeToken = tokenFactory("11111111-1111-4111-8111-111111111111");

    expect(
      initializeCustomCodePreviewStates(
        [section("custom"), section("rich", "rich_text")],
        makeToken
      )
    ).toEqual({
      custom: {
        executeJavaScript: false,
        instanceToken: "11111111-1111-4111-8111-111111111111"
      }
    });
  });

  it("invalidates an edited Section with a fresh token and stopped JavaScript", () => {
    const current: CustomCodePreviewStates = {
      custom: {
        executeJavaScript: true,
        instanceToken: "11111111-1111-4111-8111-111111111111"
      }
    };

    expect(
      invalidateCustomCodePreview(
        current,
        "custom",
        tokenFactory("22222222-2222-4222-8222-222222222222")
      )
    ).toEqual({
      custom: {
        executeJavaScript: false,
        instanceToken: "22222222-2222-4222-8222-222222222222"
      }
    });
    expect(current.custom?.executeJavaScript).toBe(true);
  });

  it.each([
    ["run", false, true],
    ["stop", true, false],
    ["reload", true, true],
    ["reload", false, false],
    ["reset_to_saved", true, false]
  ] as const)("applies %s with a fresh token", (command, initialEnabled, expectedEnabled) => {
    const current: CustomCodePreviewStates = {
      custom: {
        executeJavaScript: initialEnabled,
        instanceToken: "11111111-1111-4111-8111-111111111111"
      }
    };

    const next = applyCustomCodePreviewCommand(
      current,
      "custom",
      command,
      tokenFactory("22222222-2222-4222-8222-222222222222")
    );

    expect(next.custom).toEqual({
      executeJavaScript: expectedEnabled,
      instanceToken: "22222222-2222-4222-8222-222222222222"
    });
    expect(current.custom?.instanceToken).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("preserves state across selection/save reconciliation, removes deleted Sections, and initializes new ones", () => {
    const retained: CustomCodePreviewState = {
      executeJavaScript: true,
      instanceToken: "11111111-1111-4111-8111-111111111111"
    };
    const current = {
      retained,
      deleted: {
        executeJavaScript: false,
        instanceToken: "22222222-2222-4222-8222-222222222222"
      }
    };

    const next = reconcileCustomCodePreviewStates(
      current,
      [section("retained"), section("new"), section("rich", "rich_text")],
      tokenFactory("33333333-3333-4333-8333-333333333333")
    );

    expect(next).toEqual({
      retained,
      new: {
        executeJavaScript: false,
        instanceToken: "33333333-3333-4333-8333-333333333333"
      }
    });
  });

  it("uses browser-grade UUIDs by default without mutating persisted editor values", () => {
    const saved: SectionEditorValue = {
      contentAr: { html: "<p>عربي</p>" },
      contentEn: { html: "<p>English</p>" },
      config: { javascript: "console.log('safe fixture')" },
      status: "ACTIVE"
    };
    const snapshot = structuredClone(saved);
    const preview = initializeCustomCodePreviewStates([section("custom")]);

    expect(preview.custom?.instanceToken).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    expect(saved).toEqual(snapshot);
    expect(saved).not.toHaveProperty("instanceToken");
    expect(saved).not.toHaveProperty("executeJavaScript");
  });
});
