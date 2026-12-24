import { BadRequestException } from "@nestjs/common";
import { ValidateBy } from "class-validator";
import { z } from "zod";

const pastInstant = z.iso
  .datetime({ offset: true })
  .max(29)
  .refine((value) => {
    const instant = new Date(value);
    return (
      !/\.\d{4}/u.test(value) && instant.getUTCFullYear() > 0 && instant.getTime() < Date.now()
    );
  });

export function IsPastPublicationDate() {
  return ValidateBy({
    name: "isPastPublicationDate",
    validator: {
      validate: (value: unknown) => value === undefined || pastInstant.safeParse(value).success
    }
  });
}

export function manualPublicationDate(value?: string) {
  if (value === undefined) return undefined;
  if (!pastInstant.safeParse(value).success) {
    throw new BadRequestException({
      code: "PAST_TIMESTAMP_REQUIRED",
      message: "Choose a past publication date and time."
    });
  }
  return new Date(value);
}

// Older records may have a different Page creation date. Preserve the date readers saw.
export function blogPublicationDate(
  page: { publishedAt: Date | null; blogPost: { publishedAt: Date | null } | null },
  manual?: string
) {
  return manualPublicationDate(manual) ?? page.blogPost?.publishedAt ?? page.publishedAt;
}
