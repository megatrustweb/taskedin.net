"use client";

import { createRouteClientIsland } from "./interaction/route-client-island";
import type { TurnstileCaptchaProps } from "./turnstile-captcha.client";

const turnstileCaptchaIsland = createRouteClientIsland<TurnstileCaptchaProps>(() =>
  import("./turnstile-captcha.client").then((module) => module.TurnstileCaptcha)
);

export const TurnstileCaptchaIsland = turnstileCaptchaIsland.Component;
