# Third-party notices

## Noto Color Emoji country flags

Copyright 2021 Google Inc. All Rights Reserved. Distributed under the [SIL Open Font License 1.1](../../apps/public-website/public/brand/fonts/noto-color-emoji/OFL.txt). Keep the license and copyright notice beside the font in distributions.

The public country picker in the contact and pricing forms uses the [unmodified Google Fonts regional-indicator subset](https://fonts.gstatic.com/s/notocoloremoji/v50/Yq6P-KqIXTD0t4D9z1ESnKM3-HpFabsE4tq3luCC7p-aXxcn.0.woff2) from [Noto Color Emoji](https://github.com/googlefonts/noto-emoji), Google Fonts version 50. The [local copy](../../apps/public-website/public/brand/fonts/noto-color-emoji/flags-v50.woff2) contains only the regional indicator range U+1F1E6–U+1F1FF. Its SHA-256 is `cefc94c2f60f784c50b48bab499b4e9b1e7c3870f92091627555a35967b30552`.

The [picker](../../apps/public-website/src/components/interaction/country-flag.tsx) requests the local file only when flags are needed and native shaping is unavailable. It keeps a two-letter country code visible during loading or on failure. When updating the font, verify the subset, [license](https://github.com/google/fonts/blob/main/ofl/notocoloremoji/OFL.txt), checksum and on-demand loading in a Windows browser.
