import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CaptchaControl } from "./captcha-control";
vi.mock("./shared", () => ({ styles: {}, useAccess: () => ({ label: (key: string) => key }) }));
describe("security verification control", () => {
  const control = (props: Partial<Parameters<typeof CaptchaControl>[0]>) =>
    renderToStaticMarkup(
      <CaptchaControl
        mandated={false}
        configured={true}
        disabled={false}
        required={false}
        onChange={() => {}}
        {...props}
      />
    );
  it("does not let staff override mandate or enable unconfigured protection", () => {
    expect(control({ mandated: true })).toContain("checked");
    expect(control({ mandated: true })).toContain("disabled");
    expect(control({ configured: false })).toContain("disabled");
    expect(control({ disabled: true })).toContain("disabled");
    expect(control({})).not.toContain("disabled");
  });
  it("supports recovery after optional keys are removed", () => {
    const markup = control({ configured: false, required: true });
    expect(markup).toContain("captchaLost");
    expect(markup).not.toContain("disabled");
  });
});
