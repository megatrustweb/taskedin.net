import type {
  CustomCodeConfig,
  CustomCodeLocalizedContent
} from "@taskedin/shared-types-validation";

import {
  sanitizeCustomCodeCssForRender,
  sanitizeCustomCodeHtmlForRender
} from "./custom-code-policy.ts";

export interface CustomCodeThemeTokens {
  colorPrimary?: string;
  colorSecondary?: string;
  colorSurface?: string;
  colorSurfaceDefault?: string;
  colorSurfaceSoft?: string;
  colorTextPrimary?: string;
  colorTextMuted?: string;
  fontBody?: string;
  fontHeading?: string;
  spaceXs?: string;
  spaceSm?: string;
  spaceMd?: string;
  spaceLg?: string;
  spaceXl?: string;
  contentMaxWidth?: string;
}

export interface CustomCodeDocumentInput {
  language: "ar" | "en";
  direction: "rtl" | "ltr";
  content: CustomCodeLocalizedContent;
  config: CustomCodeConfig;
  executeJavaScript: boolean;
  nonce: string;
  instanceToken: string;
  themeTokens: CustomCodeThemeTokens;
  diagnosticsEnabled: boolean;
}

const themeTokenNames = [
  ["colorPrimary", "--color-primary"],
  ["colorSecondary", "--color-secondary"],
  ["colorSurface", "--color-surface"],
  ["colorSurfaceDefault", "--color-surface-default"],
  ["colorSurfaceSoft", "--color-surface-soft"],
  ["colorTextPrimary", "--color-text-primary"],
  ["colorTextMuted", "--color-text-muted"],
  ["fontBody", "--font-body"],
  ["fontHeading", "--font-heading"],
  ["spaceXs", "--space-xs"],
  ["spaceSm", "--space-sm"],
  ["spaceMd", "--space-md"],
  ["spaceLg", "--space-lg"],
  ["spaceXl", "--space-xl"],
  ["contentMaxWidth", "--content-max-width"]
] as const;

const baseStyle = [
  ":root{color-scheme:only light}",
  "*,*::before,*::after{box-sizing:border-box}",
  "html,body{margin:0;min-width:0;background:transparent}",
  "body{overflow-x:hidden;color:var(--color-text-primary,#25212a);font-family:var(--font-body,system-ui,sans-serif)}",
  "img,video,canvas{max-width:100%;height:auto}"
].join("");

export function customCodeContentSecurityPolicy(nonce: string): string {
  assertNonce(nonce);
  return serializePolicy(nonce, true);
}

export function customCodePreviewContentSecurityPolicy(nonce: string): string {
  assertNonce(nonce);
  return serializePolicy(nonce, false);
}

export function buildCustomCodeDocument(input: CustomCodeDocumentInput): string {
  assertNonce(input.nonce);
  const previewPolicy = customCodePreviewContentSecurityPolicy(input.nonce);
  const safeHtml = sanitizeCustomCodeHtmlForRender(input.content.html);
  const safeCss = sanitizeCustomCodeCssForRender(input.config.css);
  const themeCss = serializeThemeTokens(input.themeTokens);
  const bridge = encodeScriptRawText(buildBridge(input));
  const authorScript =
    input.config.javascriptEnabled && input.executeJavaScript
      ? `<script nonce="${escapeHtml(input.nonce)}">${encodeScriptRawText(input.config.javascript)}</script>`
      : "";

  return [
    "<!doctype html>",
    `<html lang="${input.language}" dir="${input.direction}">`,
    "<head>",
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(previewPolicy)}">`,
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="referrer" content="no-referrer">',
    `<title>${escapeHtml(input.content.frameTitle)}</title>`,
    `<style>${encodeStyleRawText(baseStyle + themeCss + safeCss)}</style>`,
    "</head>",
    `<body>${safeHtml}`,
    `<script nonce="${escapeHtml(input.nonce)}">${bridge}</script>`,
    authorScript,
    "</body></html>"
  ].join("");
}

function serializePolicy(nonce: string, includeHttpOnlyDirectives: boolean): string {
  const directives = [
    "default-src 'none'",
    "base-uri 'none'",
    "child-src 'none'",
    "connect-src 'none'",
    "font-src data:",
    "form-action 'none'",
    ...(includeHttpOnlyDirectives ? ["frame-ancestors 'self'"] : []),
    "frame-src 'none'",
    "img-src data: blob:",
    "manifest-src 'none'",
    "media-src data: blob:",
    "object-src 'none'",
    `script-src 'nonce-${nonce}'`,
    "script-src-attr 'none'",
    "style-src 'unsafe-inline'",
    "worker-src 'none'",
    ...(includeHttpOnlyDirectives ? ["sandbox allow-scripts"] : [])
  ];
  return directives.join("; ");
}

function serializeThemeTokens(tokens: CustomCodeThemeTokens): string {
  const declarations = themeTokenNames.flatMap(([property, variable]) => {
    const value = tokens[property];
    if (typeof value !== "string" || !isSafeThemeValue(value)) return [];
    return [`${variable}:${value}`];
  });
  return declarations.length > 0 ? `:root{${declarations.join(";")}}` : "";
}

function isSafeThemeValue(value: string): boolean {
  if (value.length > 256 || /[;{}<>]/.test(value)) return false;
  const declaration = `.theme-token{--value:${value}}`;
  return sanitizeCustomCodeCssForRender(declaration) === declaration;
}

function buildBridge(input: CustomCodeDocumentInput): string {
  const diagnostics = input.diagnosticsEnabled ? diagnosticBridge : publicFailureBridge;
  return `(()=>{"use strict";
const BRIDGE_VERSION=1;
const INSTANCE_TOKEN=${safeJson(input.instanceToken)};
const MIN_HEIGHT=${input.config.frame.minHeight};
const MAX_HEIGHT=${input.config.frame.maxHeight};
function post(type,payload={}){parent.postMessage({version:BRIDGE_VERSION,instanceToken:INSTANCE_TOKEN,type,...payload},"*")}
${diagnostics}
let heightTimer=0;
let nextHeightAt=0;
let lastHeight=0;
function measuredHeight(){
  const root=document.documentElement;
  // The root scroll height has a viewport floor. Only use it for real overflow.
  const overflow=root.scrollHeight>root.clientHeight?root.scrollHeight:0;
  const height=Math.max(document.body?.scrollHeight??0,root.getBoundingClientRect().height,overflow);
  return Math.min(MAX_HEIGHT,Math.max(MIN_HEIGHT,Math.ceil(height)))
}
function flushHeight(){heightTimer=0;const now=Date.now();if(now<nextHeightAt){heightTimer=setTimeout(flushHeight,nextHeightAt-now);return}nextHeightAt=now+100;const height=measuredHeight();if(height!==lastHeight){lastHeight=height;post("height",{height})}}
function scheduleHeight(){if(heightTimer)return;heightTimer=setTimeout(flushHeight,Math.max(0,nextHeightAt-Date.now()))}
addEventListener("message",event=>{const data=event.data;if(event.source!==parent||!data||typeof data!=="object"||Object.keys(data).length!==2||data.type!=="taskedin:custom-code-parent-ready"||data.instanceToken!==INSTANCE_TOKEN)return;post("ready");lastHeight=0;scheduleHeight()});
if("ResizeObserver" in globalThis){const sizeObserver=new ResizeObserver(scheduleHeight);sizeObserver.observe(document.documentElement);if(document.body)sizeObserver.observe(document.body)}
function announceReady(){setTimeout(()=>{post("ready");scheduleHeight();setInterval(()=>post("heartbeat"),500)},0)}
if(document.readyState==="complete")announceReady();else addEventListener("load",announceReady,{once:true});
})();`;
}

const publicFailureBridge = `let failurePosted=false;
function postFailure(){if(failurePosted)return;failurePosted=true;post("runtime-error")}
addEventListener("error",postFailure);
addEventListener("unhandledrejection",postFailure);`;

const diagnosticBridge = `const MAX_DIAGNOSTICS=100;
const MAX_DIAGNOSTIC_LENGTH=4096;
let diagnosticCount=0;
let diagnosticsReady=false;
const pendingDiagnostics=[];
function safeString(value){const seen=new WeakSet();try{const serialized=typeof value==="string"?value:JSON.stringify(value,(_key,item)=>{if(typeof item==="object"&&item!==null){if(seen.has(item))return "[Circular]";seen.add(item)}return item});return String(serialized??value).slice(0,MAX_DIAGNOSTIC_LENGTH)}catch{return "[Unserializable value]"}}
function deliverDiagnostic(entry){parent.postMessage({version:BRIDGE_VERSION,instanceToken:INSTANCE_TOKEN,...entry},"*")}
function queueDiagnostic(entry){if(diagnosticsReady)deliverDiagnostic(entry);else pendingDiagnostics.push(entry)}
function emitDiagnostic(entry){if(diagnosticCount>=MAX_DIAGNOSTICS)return;if(diagnosticCount===MAX_DIAGNOSTICS-1){diagnosticCount++;queueDiagnostic({type:"console",level:"warn",message:"Further diagnostics truncated."});return}diagnosticCount++;queueDiagnostic(entry)}
function enableDiagnostics(){if(diagnosticsReady)return;diagnosticsReady=true;for(const entry of pendingDiagnostics.splice(0))deliverDiagnostic(entry)}
addEventListener("message",event=>{const data=event.data;if(event.source!==parent||!data||typeof data!=="object"||data.type!=="taskedin:custom-code-diagnostics-ready"||data.instanceToken!==INSTANCE_TOKEN)return;enableDiagnostics()});
setTimeout(enableDiagnostics,250);
for(const level of ["debug","info","log","warn","error"]){const original=console[level]?.bind(console);console[level]=(...args)=>{original?.(...args);emitDiagnostic({type:"console",level,message:args.map(safeString).join(" ").slice(0,MAX_DIAGNOSTIC_LENGTH)})}}
addEventListener("error",(event)=>emitDiagnostic({type:"runtime-error",message:safeString(event.message||"Runtime error")}));
addEventListener("unhandledrejection",(event)=>emitDiagnostic({type:"runtime-error",message:safeString(event.reason)}));`;

function assertNonce(nonce: string): void {
  if (!/^[A-Za-z0-9+/_=-]{16,128}$/.test(nonce)) {
    throw new Error("Custom code document nonce is invalid.");
  }
}

function safeJson(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function encodeScriptRawText(value: string): string {
  return value
    .replace(/<\/script/gi, (match) => `\\x3C${match.slice(1)}`)
    .replace(/<!--/g, "\\x3C!--")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function encodeStyleRawText(value: string): string {
  return value.replace(/<\/style/gi, (match) => `\\3C ${match.slice(1)}`);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
