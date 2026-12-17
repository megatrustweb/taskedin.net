import { describe, expect, it } from "vitest";

import { inferDestinationState, selectDestination } from "./destination-picker-state";

describe("CTA destination picker state", () => {
  it("selects exactly one normalized destination and clears every competing field", () => {
    const current = { externalLinkKey: "trial", link: "/old", pageId: "old" };

    expect(selectDestination(current, { kind: "page", value: "page-features" })).toEqual({
      externalLinkKey: "",
      link: "",
      pageId: "page-features"
    });
    expect(selectDestination(current, { kind: "path", value: "#plans" })).toEqual({
      externalLinkKey: "",
      link: "#plans",
      pageId: ""
    });
    expect(selectDestination(current, { kind: "external", value: "free_trial" })).toEqual({
      externalLinkKey: "free_trial",
      link: "",
      pageId: ""
    });
    expect(selectDestination(current, { kind: "none" })).toEqual({
      externalLinkKey: "",
      link: "",
      pageId: ""
    });
  });

  it("infers normalized Page, path, External Link, and empty selections", () => {
    expect(inferDestinationState({ externalLinkKey: "", link: "", pageId: "features" })).toEqual({
      kind: "page",
      value: "features"
    });
    expect(inferDestinationState({ externalLinkKey: "", link: "#plans", pageId: "" })).toEqual({
      kind: "path",
      value: "#plans"
    });
    expect(inferDestinationState({ externalLinkKey: "free_trial", link: "", pageId: "" })).toEqual({
      kind: "external",
      value: "free_trial"
    });
    expect(inferDestinationState({ externalLinkKey: "", link: "", pageId: "" })).toEqual({
      kind: "none"
    });
  });

  it("reports legacy, invalid, and conflicting values without rewriting them", () => {
    expect(inferDestinationState({ link: "https://legacy.example.test" })).toEqual({
      kind: "legacy",
      warningKey: "common.cta.warning.legacyExternal"
    });
    expect(
      inferDestinationState({ externalLinkKey: "", link: "javascript:alert(1)", pageId: "" })
    ).toEqual({
      kind: "invalid",
      warningKey: "common.cta.warning.unsafe"
    });
    expect(
      inferDestinationState({ externalLinkKey: "trial", link: "/old", pageId: "page-old" })
    ).toEqual({
      kind: "conflict",
      warningKey: "common.cta.warning.conflict"
    });
  });

  it("accepts safe direct HTTP only for explicitly opted-in popup editors", () => {
    const fields = { externalLinkKey: "", link: "https://example.test/trial", pageId: "" };
    expect(inferDestinationState(fields).kind).toBe("legacy");
    expect(inferDestinationState(fields, { allowDirectHttp: true })).toEqual({
      kind: "path",
      value: "https://example.test/trial"
    });
    expect(
      inferDestinationState(
        { externalLinkKey: "", link: "javascript:alert(1)", pageId: "" },
        { allowDirectHttp: true }
      ).kind
    ).toBe("invalid");
  });
});
