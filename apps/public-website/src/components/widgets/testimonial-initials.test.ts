import { describe, expect, it } from "vitest";

import { testimonialInitials } from "./testimonial-initials";

describe("testimonialInitials", () => {
  it("uses the first letters of the first and last English names", () => {
    expect(testimonialInitials("Amal Al-Khateeb", "en")).toBe("AA");
    expect(testimonialInitials("  Lina   Mansour  ", "en")).toBe("LM");
  });

  it("supports independently authored Arabic names", () => {
    expect(testimonialInitials("أمل الخطيب", "ar")).toBe("أا");
    expect(testimonialInitials("سلمى فريد", "ar")).toBe("سف");
  });

  it("returns one initial for a single-word name and nothing for empty content", () => {
    expect(testimonialInitials("Taskedin", "en")).toBe("T");
    expect(testimonialInitials("   ", "en")).toBe("");
  });
});
