import { describe, expect, it } from "vitest";

import type { PublicHomeBatch1WidgetState } from "./public-home-batch-1-migration.ts";
import {
  buildPublicHomeTestimonials,
  migratePublicHomeTestimonialsV1,
  publicHomeTestimonialsV1MigrationKey
} from "./public-home-testimonials-migration.ts";

function testimonialState(): PublicHomeBatch1WidgetState {
  return {
    key: "cards_grid",
    config: { presentation: { preset: "testimonialCarousel" } },
    contentAr: {
      testimonials: [{ name: "أمل الخطيب" }, { name: "عمر حسن" }, { name: "ندى السيد" }]
    },
    contentEn: {
      testimonials: [
        { name: "Amal Al‑Khateeb" },
        { name: "Omar Hassan" },
        { name: "Nada Al‑Sayed" }
      ]
    }
  };
}

describe("Home testimonial carousel seed migration", () => {
  it("upgrades the recognized three-card seed to six bilingual profiles", () => {
    const result = migratePublicHomeTestimonialsV1(testimonialState());

    expect(result.changed).toBe(true);
    expect(result.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 6_000,
      loop: true,
      seedMigrations: { [publicHomeTestimonialsV1MigrationKey]: true }
    });
    expect(result.contentEn.testimonials).toHaveLength(6);
    expect(result.contentAr.testimonials).toHaveLength(6);
    expect(result.contentEn.testimonials).toEqual(buildPublicHomeTestimonials("en"));
    expect(result.contentAr.testimonials).toEqual(buildPublicHomeTestimonials("ar"));
  });

  it("preserves customized testimonial collections and explicit carousel settings", () => {
    const current = testimonialState();
    current.config = {
      ...current.config,
      autoplay: false,
      autoplayIntervalMs: 8_000,
      loop: false
    };
    current.contentEn.testimonials = [{ name: "Custom profile" }];
    current.contentAr.testimonials = [];

    const result = migratePublicHomeTestimonialsV1(current);

    expect(result.contentEn.testimonials).toEqual([{ name: "Custom profile" }]);
    expect(result.contentAr.testimonials).toEqual([]);
    expect(result.config).toMatchObject({
      autoplay: false,
      autoplayIntervalMs: 8_000,
      loop: false
    });
  });

  it("runs once and ignores non-testimonial card presets", () => {
    const migrated = migratePublicHomeTestimonialsV1(testimonialState());
    expect(migratePublicHomeTestimonialsV1(migrated).changed).toBe(false);

    const other = testimonialState();
    other.config = { presentation: { preset: "showcaseSlider" } };
    expect(migratePublicHomeTestimonialsV1(other)).toEqual({ ...other, changed: false });
  });
});
