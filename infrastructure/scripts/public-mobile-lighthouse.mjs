// On animated pages a short trace can end before the full CPU quiet window.
// Collect a longer trace without changing throttling or the scoring thresholds.
export default {
  extends: "lighthouse:default",
  settings: { cpuQuietThresholdMs: 8200, pauseAfterLoadMs: 14500 }
};
