import type { FieldConfig } from "./types";

const intervalDefaults = {
  showcaseSlider: 3500,
  testimonialCarousel: 6000,
  solutionTabs: 5000,
  useCasesSlider: 3000,
  blogsFeatured: 3500,
  aboutCapabilities: 5000
};
type SliderPreset = keyof typeof intervalDefaults;
export function isSliderPreset(preset: string): preset is SliderPreset {
  return Object.hasOwn(intervalDefaults, preset);
}
export const sliderFlags = {
  autoplay: true,
  loop: true,
  pauseOnHover: false,
  pauseOnHold: true
};
const labels = {
  autoplay: "Autoplay",
  loop: "Loop continuously",
  pauseOnHover: "Pause on hover",
  pauseOnHold: "Pause on hold"
};
export const sliderKeys = Object.keys(sliderFlags) as Array<keyof typeof sliderFlags>;
export function sliderFields(preset: SliderPreset): FieldConfig[] {
  const config = { target: "config", presets: [preset] } as const;
  return [
    ...sliderKeys.map((key) => ({
      ...config,
      key,
      kind: "boolean" as const,
      label: labels[key],
      defaultValue: sliderFlags[key]
    })),
    {
      ...config,
      key: "autoplayIntervalMs",
      kind: "number",
      label: "Autoplay interval (milliseconds)",
      defaultValue: intervalDefaults[preset],
      min: 3000,
      max: 60000,
      step: 1
    }
  ];
}
