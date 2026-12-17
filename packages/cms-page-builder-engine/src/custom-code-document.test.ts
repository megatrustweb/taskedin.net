import { describe, expect, it } from "vitest";

import {
  buildCustomCodeDocument,
  customCodeContentSecurityPolicy,
  customCodePreviewContentSecurityPolicy,
  type CustomCodeDocumentInput
} from "./custom-code-document.ts";

const nonce = "0123456789abcdef0123456789abcdef";
const token = "788685af-af3d-4d2d-a0a3-e764d45bb366";

function input(overrides: Partial<CustomCodeDocumentInput> = {}): CustomCodeDocumentInput {
  return {
    language: "en",
    direction: "ltr",
    content: {
      version: 1,
      html: '<main class="card"><h1>Hello</h1></main>',
      frameTitle: "Custom content"
    },
    config: {
      version: 1,
      css: ".card { color: var(--color-primary); }",
      javascript: "document.body.dataset.executed = 'yes';",
      javascriptEnabled: true,
      frame: {
        layout: "contained",
        minHeight: 160,
        fallbackHeight: 480,
        maxHeight: 1200
      }
    },
    executeJavaScript: false,
    nonce,
    instanceToken: token,
    themeTokens: {
      colorPrimary: "#71509c",
      colorSecondary: "#6ebbb9",
      colorSurface: "#ffffff",
      colorTextPrimary: "#25212a",
      fontBody: "Inter, Arial, sans-serif",
      fontHeading: "Montserrat Alternates, Arial, sans-serif",
      spaceMd: "16px",
      contentMaxWidth: "1440px"
    },
    diagnosticsEnabled: false,
    ...overrides
  };
}

describe("custom code CSP", () => {
  it("serializes the exact public policy without permissive sources", () => {
    const policy = customCodeContentSecurityPolicy(nonce);

    expect(policy).toBe(
      "default-src 'none'; base-uri 'none'; child-src 'none'; connect-src 'none'; " +
        "font-src data:; form-action 'none'; frame-ancestors 'self'; frame-src 'none'; " +
        "img-src data: blob:; manifest-src 'none'; media-src data: blob:; object-src 'none'; " +
        `script-src 'nonce-${nonce}'; script-src-attr 'none'; style-src 'unsafe-inline'; ` +
        "worker-src 'none'; sandbox allow-scripts"
    );
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("script-src 'unsafe-inline'");
    expect(policy).not.toMatch(/https?:|\*|localhost/i);
  });

  it("uses only meta-supported restrictions for preview", () => {
    const policy = customCodePreviewContentSecurityPolicy(nonce);

    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain(`script-src 'nonce-${nonce}'`);
    expect(policy).not.toContain("frame-ancestors");
    expect(policy).not.toContain("sandbox");
  });

  it("rejects a nonce that could alter the policy or a script attribute", () => {
    expect(() => customCodeContentSecurityPolicy('valid-looking"; script-src *')).toThrow(
      "Custom code document nonce is invalid."
    );
    expect(() =>
      buildCustomCodeDocument(input({ nonce: 'valid-looking"><script>alert(1)</script>' }))
    ).toThrow("Custom code document nonce is invalid.");
  });

  it("places preview CSP before every other head element", () => {
    const document = buildCustomCodeDocument(input());
    const head = document.slice(document.indexOf("<head>"), document.indexOf("</head>"));

    expect(head).toMatch(/^<head><meta http-equiv="Content-Security-Policy"/);
    expect(head.indexOf("Content-Security-Policy")).toBeLessThan(head.indexOf("charset="));
  });
});

describe("custom code document", () => {
  it("renders locale, escaped title, reset styles, and only allowlisted theme variables", () => {
    const value = input({
      language: "ar",
      direction: "rtl",
      content: {
        version: 1,
        html: "<p>مرحبًا</p>",
        frameTitle: 'محتوى <خاص> & "آمن"'
      },
      themeTokens: {
        colorPrimary: "#71509c",
        contentMaxWidth: "1440px",
        // Verify that runtime excess properties cannot become CSS variable names.
        unknownToken: "red"
      } as CustomCodeDocumentInput["themeTokens"]
    });
    const document = buildCustomCodeDocument(value);

    expect(document).toContain('<html lang="ar" dir="rtl">');
    expect(document).toContain("<title>محتوى &lt;خاص&gt; &amp; &quot;آمن&quot;</title>");
    expect(document).toContain("--color-primary:#71509c");
    expect(document).toContain("--content-max-width:1440px");
    expect(document).not.toContain("unknownToken");
    expect(document).toContain("background:transparent");
    expect(document).toContain("<p>مرحبًا</p>");
  });

  it("fails closed when render-time HTML or CSS policy validation rejects stored source", () => {
    const document = buildCustomCodeDocument(
      input({
        content: {
          version: 1,
          html: '<script src="https://example.test/bad.js"></script><p>must not survive</p>',
          frameTitle: "Unsafe"
        },
        config: {
          ...input().config,
          css: '.card { background:url("https://example.test/pixel.png") }'
        }
      })
    );

    expect(document).not.toContain("must not survive");
    expect(document).not.toContain("example.test");
  });

  it("uses nonce-bearing system and author scripts and requires both enablement flags", () => {
    const stopped = buildCustomCodeDocument(input());
    const disabled = buildCustomCodeDocument(
      input({
        executeJavaScript: true,
        config: { ...input().config, javascriptEnabled: false }
      })
    );
    const running = buildCustomCodeDocument(input({ executeJavaScript: true }));

    expect(stopped).not.toContain("dataset.executed");
    expect(disabled).not.toContain("dataset.executed");
    expect(running).toContain("dataset.executed");
    expect(running.match(new RegExp(`<script nonce="${nonce}">`, "g"))).toHaveLength(2);
    expect(running).not.toContain("<script>");
  });

  it("neutralizes raw-text terminators and line separators without adding executable elements", () => {
    const javascript = [
      'const end = "</script><script>globalThis.injected = true</script>";',
      'const comment = "<!--";',
      'const separators = "line paragraph ";'
    ].join("\n");
    const document = buildCustomCodeDocument(
      input({
        executeJavaScript: true,
        config: {
          ...input().config,
          css: '.card::after { content: "</style><script>bad()</script>"; }',
          javascript
        }
      })
    );

    expect(document.match(new RegExp(`<script nonce="${nonce}">`, "g"))).toHaveLength(2);
    expect(document.match(/<\/script>/g)).toHaveLength(2);
    expect(document).not.toContain("</script><script>");
    expect(document).not.toContain("<!--");
    expect(document).not.toContain(" ");
    expect(document).not.toContain(" ");
    expect(document).not.toContain("bad()");
    expect(document).toContain("\\x3C/script");
    expect(document).toContain("\\x3C!--");
    expect(document).toContain("\\u2028");
    expect(document).toContain("\\u2029");
  });
});

describe("custom code bridge source", () => {
  it("emits versioned token-bound ready and rate-limited clamped height messages", () => {
    const document = buildCustomCodeDocument(input());

    expect(document).toContain(`const INSTANCE_TOKEN=${JSON.stringify(token)}`);
    expect(document).toContain("version:BRIDGE_VERSION,instanceToken:INSTANCE_TOKEN");
    expect(document).toContain('post("ready")');
    expect(document).toContain('post("heartbeat")');
    expect(document).toContain("setInterval");
    expect(document).toContain(
      'setTimeout(()=>{post("ready");scheduleHeight();setInterval(()=>post("heartbeat"),500)},0)'
    );
    expect(document).toContain('addEventListener("load",announceReady,{once:true})');
    expect(document).toContain('post("height",{height})');
    expect(document).toContain("Math.min(MAX_HEIGHT,Math.max(MIN_HEIGHT");
    expect(document).toContain("nextHeightAt=now+100");
    expect(document).toContain("new ResizeObserver(scheduleHeight)");
    expect(document).toContain('data.type!=="taskedin:custom-code-parent-ready"');
    expect(document).toContain('post("ready");lastHeight=0;scheduleHeight()');
    expect(document).toContain("observe(document.documentElement)");
  });

  it("measures the content box independently of the previous iframe viewport", () => {
    const document = buildCustomCodeDocument(input());
    expect(document).toContain("root.getBoundingClientRect().height");
    expect(document).toContain("root.scrollHeight>root.clientHeight?root.scrollHeight:0");
  });

  it("bounds protected-preview diagnostics and serializes cyclic values safely", () => {
    const document = buildCustomCodeDocument(input({ diagnosticsEnabled: true }));

    expect(document).toContain("const MAX_DIAGNOSTICS=100");
    expect(document).toContain("const MAX_DIAGNOSTIC_LENGTH=4096");
    expect(document).toContain('type!=="taskedin:custom-code-diagnostics-ready"');
    expect(document).toContain("pendingDiagnostics.splice(0)");
    expect(document).toContain("setTimeout(enableDiagnostics,250)");
    expect(document).toContain('return "[Circular]"');
    expect(document).toContain('type:"console"');
    expect(document).toContain('type:"runtime-error"');
    expect(document).toContain("Further diagnostics truncated.");
    expect(document).toContain('addEventListener("unhandledrejection"');
  });

  it("omits diagnostic detail forwarding from public documents", () => {
    const document = buildCustomCodeDocument(input({ diagnosticsEnabled: false }));

    expect(document).not.toContain("MAX_DIAGNOSTICS");
    expect(document).not.toContain('type:"console"');
    expect(document).not.toContain("event.reason");
    expect(document).not.toContain("event.message");
    expect(document).toContain('post("runtime-error")');
  });
});
