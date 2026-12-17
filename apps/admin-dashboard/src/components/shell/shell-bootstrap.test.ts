import { describe, expect, it, vi } from "vitest";
import { loadAdminShellData } from "./shell-bootstrap";

describe("loadAdminShellData", () => {
  const fullAccess = { permissions: ["branding.read", "settings.read", "media.read"] };

  it("does not request restricted resources on page editor routes", async () => {
    const api = {
      branding: vi.fn(async () => ({ id: "brand-1", primaryLogoMediaId: "logo-1" })),
      siteSettings: vi.fn(),
      mediaOptions: vi.fn()
    };
    await loadAdminShellData(api, { permissions: ["pages.read", "pages.write"] });
    expect(api.branding).not.toHaveBeenCalled();
    await loadAdminShellData(api, { permissions: ["branding.read"] });
    expect(api.branding).toHaveBeenCalledOnce();
    expect(api.siteSettings).not.toHaveBeenCalled();
    expect(api.mediaOptions).not.toHaveBeenCalled();
  });
  it("loads page artwork for editors with media access and no branding access", async () => {
    const api = { branding: vi.fn(), siteSettings: vi.fn(), mediaOptions: vi.fn(async () => []) };
    await loadAdminShellData(api, { permissions: ["pages.write", "media.read"] });
    expect(api.branding).not.toHaveBeenCalled();
    expect(api.mediaOptions).toHaveBeenCalledOnce();
  });
  it("loads media when branding references a primary logo", async () => {
    const api = {
      branding: vi.fn(async () => ({ id: "brand-1", primaryLogoMediaId: "logo-1" })),
      siteSettings: vi.fn(async () => ({
        id: "site-1",
        defaultLanguage: "AR" as const,
        maintenanceMode: false
      })),
      mediaOptions: vi.fn(async () => [])
    };
    const result = await loadAdminShellData(api, fullAccess);
    expect(api.mediaOptions).toHaveBeenCalledOnce();
    expect(result.branding?.id).toBe("brand-1");
    expect(result.siteSettings?.id).toBe("site-1");
  });

  it("loads media when the public-header light logo is configured without a primary logo", async () => {
    const api = {
      branding: vi.fn(async () => ({ id: "brand-1", lightLogoMediaId: "light-logo-1" })),
      siteSettings: vi.fn(async () => ({
        id: "site-1",
        defaultLanguage: "EN" as const,
        maintenanceMode: false
      })),
      mediaOptions: vi.fn(async () => [])
    };

    await loadAdminShellData(api, fullAccess);

    expect(api.mediaOptions).toHaveBeenCalledOnce();
  });

  it("returns null data instead of throwing when optional requests fail", async () => {
    const api = {
      branding: vi.fn(async () => Promise.reject(new Error("offline"))),
      siteSettings: vi.fn(async () => Promise.reject(new Error("offline"))),
      mediaOptions: vi.fn(async () => Promise.reject(new Error("offline")))
    };
    await expect(loadAdminShellData(api, fullAccess)).resolves.toEqual({
      branding: null,
      siteSettings: null,
      media: []
    });
    expect(api.mediaOptions).not.toHaveBeenCalled();
  });

  it("keeps successful settings when the optional media request fails", async () => {
    const api = {
      branding: vi.fn(async () => ({ id: "brand-1", primaryLogoMediaId: "logo-1" })),
      siteSettings: vi.fn(async () => ({
        id: "site-1",
        defaultLanguage: "EN" as const,
        maintenanceMode: false
      })),
      mediaOptions: vi.fn(async () => Promise.reject(new Error("offline")))
    };
    await expect(loadAdminShellData(api, fullAccess)).resolves.toMatchObject({
      branding: { id: "brand-1" },
      siteSettings: { id: "site-1" },
      media: []
    });
  });
});
