import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardCarousel } from "./collection-islands.client";
import { carouselLabels } from "./interaction-labels";

async function renderShowcase(direction: "rtl" | "ltr", progressiveChunkSize: number) {
  const stream = await renderToReadableStream(
    <main>
      <CardCarousel
        className="home-card-rail"
        direction={direction}
        footerAction={<a href="/features">Features</a>}
        intensity={0}
        labels={carouselLabels(direction === "rtl" ? "ar" : "en", {})}
        preloadShowcaseImages
        sectionMotion="none"
        widgetId="showcase"
      >
        {[1, 2, 3].map((id) => (
          <a className="home-card" href={`/features/${id}`} key={id}>
            {direction === "rtl" ? "ميزة" : "Feature"} {id}
          </a>
        ))}
      </CardCarousel>
    </main>,
    { progressiveChunkSize }
  );
  return new Response(stream).text();
}

describe("showcase before hydration", () => {
  it.each(["rtl", "ltr"] as const)(
    "keeps the original %s links in a pending stream",
    async (dir) => {
      const html = await renderShowcase(dir, 1);
      const [shell, rest] = html.split("</main>");
      expect(shell).toContain("<template");
      expect(shell).toContain("<noscript>");
      expect(shell).toContain(`dir="${dir}"`);
      expect(shell?.match(/class="home-card"/g)).toHaveLength(3);
      expect(shell).toContain('href="/features/3"');
      expect(shell).toContain('href="/features"');
      expect(shell).not.toContain("<button");
      expect(rest).toContain('data-carousel="showcase"');
    }
  );

  it("avoids an additional list when the server inlines the carousel", async () => {
    const html = await renderShowcase("ltr", 65536);
    expect(html).not.toContain("<noscript>");
    expect(html.match(/class="home-card"/g)).toHaveLength(3);
  });
});
