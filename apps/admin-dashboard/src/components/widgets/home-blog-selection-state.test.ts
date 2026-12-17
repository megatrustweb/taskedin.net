import { describe, expect, it } from "vitest";

import type { BlogPost } from "../../lib/types";
import {
  moveSelectedBlogPost,
  normalizeSelectedBlogPostIds,
  toggleSelectedBlogPost
} from "./home-blog-selection-state";

const posts = ["one", "two", "three", "four"].map((id) => ({ id })) as BlogPost[];

describe("Home Blog selection state", () => {
  it("keeps available unique IDs in display order and caps them at three", () => {
    expect(
      normalizeSelectedBlogPostIds(["two", "missing", "one", "two", "three", "four"], posts)
    ).toEqual(["two", "one", "three"]);
  });

  it("prevents a fourth selection while allowing removal and reordering", () => {
    const selected = ["one", "two", "three"];

    expect(toggleSelectedBlogPost(selected, "four")).toEqual(selected);
    expect(toggleSelectedBlogPost(selected, "two")).toEqual(["one", "three"]);
    expect(moveSelectedBlogPost(selected, 2, 0)).toEqual(["three", "one", "two"]);
  });
});
