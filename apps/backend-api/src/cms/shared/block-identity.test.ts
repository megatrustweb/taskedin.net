import { describe, expect, it } from "vitest";
import { blockIdentityUpdate } from "./block-identity.js";
import { blockFilter } from "../blocks/block-query.js";

const legacy = {
  key: "feature_detail.problem_solved.featureDetailProblem",
  nameEn: "Five-Card Grid",
  nameAr: "شبكة خمس بطاقات"
};

describe("Alternating Cards identity", () => {
  it("applies the current bilingual labels only to the previous fixed-count identity", () => {
    expect(blockIdentityUpdate(legacy)).toMatchObject({
      nameAr: "شبكة بطاقات متناوبة",
      nameEn: "Alternating Cards"
    });
    expect(blockIdentityUpdate({ ...legacy, nameEn: "Custom" })).toBeUndefined();
    expect(blockIdentityUpdate({ ...legacy, key: "unrelated" })).toBeUndefined();
    expect(blockIdentityUpdate(null)).toBeUndefined();
  });

  it.each(["Alternating Cards", "بطاقات متناوبة"])(
    "includes existing definitions when searching for %s",
    (search) => {
      expect(blockFilter({ search, page: 1, pageSize: 20 }, []).OR).toContainEqual({
        key: { in: [legacy.key] }
      });
    }
  );
});
