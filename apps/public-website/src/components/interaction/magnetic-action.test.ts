import { describe, expect, it } from "vitest";

import {
  magneticActionMaximumTravel,
  magneticActionPadding,
  magneticActionStrength,
  magneticActionTarget
} from "./magnetic-action-motion";

describe("MagneticAction interaction helpers", () => {
  const bounds = { height: 50, left: 100, top: 200, width: 160 };

  it("pulls toward nearby pointers with bounded, axis-aware travel", () => {
    expect(magneticActionTarget(180, 225, bounds)).toEqual({ x: 0, y: 0 });
    expect(magneticActionTarget(100, 200, bounds)).toEqual({
      x: -magneticActionMaximumTravel.x,
      y: -25 / magneticActionStrength
    });
    expect(magneticActionTarget(260, 250, bounds)).toEqual({
      x: magneticActionMaximumTravel.x,
      y: 25 / magneticActionStrength
    });
  });

  it("activates through the proximity field and rests outside it", () => {
    expect(magneticActionTarget(bounds.left - magneticActionPadding, 225, bounds)).toEqual({
      x: -magneticActionMaximumTravel.x,
      y: 0
    });
    expect(magneticActionTarget(bounds.left - magneticActionPadding - 1, 225, bounds)).toBeNull();
    expect(magneticActionTarget(0, 0, { ...bounds, height: 0 })).toBeNull();
  });
});
