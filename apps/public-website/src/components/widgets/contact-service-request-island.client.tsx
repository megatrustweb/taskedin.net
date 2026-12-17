"use client";

import type { ServiceRequestFormProps } from "../service-request-form";
import { createRouteClientIsland } from "../interaction/route-client-island";

const serviceRequestFormIsland = createRouteClientIsland<ServiceRequestFormProps>(() =>
  import("../service-request-form").then((module) => module.ServiceRequestForm)
);

export type { ServiceRequestFormLabels } from "../service-request-form";

export const ContactServiceRequestIsland = serviceRequestFormIsland.Component;
export const preloadContactServiceRequestIsland = serviceRequestFormIsland.preload;
