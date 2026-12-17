import { describe, expect, it } from "vitest";

import {
  mobileShowcaseMagneticTarget,
  mobileShowcaseMaximumTravel
} from "./mobile-showcase-magnetic-motion";

describe("mobile showcase magnetic media", () => {
  const section = { height: 400, left: 100, top: 200, width: 800 };

  it("rests at the center of the section", () => {
    expect(mobileShowcaseMagneticTarget(500, 400, section)).toEqual({ x: 0, y: 0 });
  });

  it("follows the pointer with bounded travel", () => {
    expect(mobileShowcaseMagneticTarget(100, 200, section)).toEqual({
      x: -mobileShowcaseMaximumTravel.x,
      y: -mobileShowcaseMaximumTravel.y
    });
    expect(mobileShowcaseMagneticTarget(900, 600, section)).toEqual({
      x: mobileShowcaseMaximumTravel.x,
      y: mobileShowcaseMaximumTravel.y
    });
  });

  it("clamps outside coordinates and ignores empty geometry", () => {
    expect(mobileShowcaseMagneticTarget(1_500, -100, section)).toEqual({
      x: mobileShowcaseMaximumTravel.x,
      y: -mobileShowcaseMaximumTravel.y
    });
    expect(mobileShowcaseMagneticTarget(500, 400, { ...section, width: 0 })).toEqual({
      x: 0,
      y: 0
    });
  });
});
