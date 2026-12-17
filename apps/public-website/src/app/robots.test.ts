import { describe, expect, it, vi } from "vitest";
const bootstrap = vi.hoisted(() => vi.fn());
vi.mock("../lib/api-client", () => ({ getPublicBootstrap: bootstrap }));
import robots from "./robots";
describe("public robots metadata", () => {
  it("takes crawler paths and sitemap from the current CMS", async () => {
    bootstrap.mockResolvedValueOnce({
      siteSettings: { siteUrl: "https://taskedin.example", robotsTxt: "/دليل/*" }
    });
    expect(await robots()).toMatchObject({
      rules: [
        { userAgent: "*", allow: "/", disallow: expect.arrayContaining(["/admin", "/دليل/*"]) }
      ],
      sitemap: "https://taskedin.example/sitemap.xml"
    });
    bootstrap.mockResolvedValueOnce({ siteSettings: { sitemapEnabled: false, robotsTxt: "/" } });
    const restricted = await robots();
    expect(restricted.sitemap).toBeUndefined();
    expect(restricted.rules).toEqual([
      expect.objectContaining({ disallow: expect.arrayContaining(["/"]) })
    ]);
  });
  it("keeps reserved routes out of crawler access when bootstrap fails", async () => {
    bootstrap.mockRejectedValueOnce(new Error("offline"));
    expect((await robots()).rules).toEqual([
      expect.objectContaining({ disallow: expect.arrayContaining(["/api", "/preview"]) })
    ]);
  });
});
