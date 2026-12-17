import { z } from "zod";

import { isoCountryCodes } from "./iso-country.ts";

export const isoCountryCodeSchema = z.enum(isoCountryCodes);
