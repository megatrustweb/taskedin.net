import { describe, expect, it } from "vitest";

import { classifyAppDownloadPlatform } from "./app-download-platform.js";

describe("classifyAppDownloadPlatform", () => {
  it.each([
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8)", "android"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", "ios"],
    ["Mozilla/5.0 (iPad; CPU OS 17_6 like Mac OS X)", "ios"],
    ["Mozilla/5.0 (iPod touch; CPU iPhone OS 16_7 like Mac OS X)", "ios"],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      "ios"
    ]
  ])("classifies supported mobile user agents", (userAgent, expected) => {
    expect(classifyAppDownloadPlatform(userAgent)).toBe(expected);
  });

  it.each([
    undefined,
    "",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36",
    "Googlebot/2.1 (+http://www.google.com/bot.html)",
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Googlebot-Mobile/2.1"
  ])("keeps desktop, empty, and bot traffic on the chooser", (userAgent) => {
    expect(classifyAppDownloadPlatform(userAgent)).toBe("other");
  });
});
