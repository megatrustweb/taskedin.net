import { previewImage } from "./preview-destination";

// A fixed blank document. Destination markup never becomes srcDoc or enters the live page.
export const previewDocument = `<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"></head><body inert></body></html>`;

const tags = new Set(
  "div span header nav main section article aside figure figcaption h1 h2 h3 h4 h5 h6 p br a b strong i u em small s mark time ul ol li dl dt dd details summary button picture img bdi blockquote table tr td th tbody thead".split(
    " "
  )
);
const attributes =
  /^(?:class|dir|lang|hidden|open|width|height|aria-hidden|aria-current|data-[a-z0-9-]+)$/;

function imageSource(node: Element) {
  const picture = node.closest("picture");
  const candidates =
    picture?.querySelector('source[type="image/webp"]')?.getAttribute("srcset") ??
    picture?.querySelector("source")?.getAttribute("srcset") ??
    node.getAttribute("srcset");
  let selected: string | null = null;
  for (const candidate of candidates?.split(",") ?? []) {
    const [url, width] = candidate.trim().split(/\s+/);
    const safe = previewImage(url, location.origin);
    if (!safe) continue;
    selected = safe;
    if (parseInt(width, 10) >= 320) break;
  }
  return selected ?? previewImage(node.getAttribute("src"), location.origin);
}

function createSnapshot(shell: Element, target: Document) {
  let images = 0;
  let count = 0;
  function copy(source: Element, depth: number): HTMLElement | null {
    const tag = source.localName;
    if (!tags.has(tag) || depth > 45 || ++count > 2000) return null;
    if (source.matches(".shell-submenu, .shell-mobile-actions, .shell-drawer-header")) return null;
    const node = target.createElement(tag);
    for (const { name, value } of Array.from(source.attributes)) {
      if (attributes.test(name)) node.setAttribute(name, value);
    }
    // Keep structured layout and theme tokens, never inline resource references.
    const style = source.getAttribute("style");
    if (style && !/url|image-set|\\|\/\*/i.test(style)) node.style.cssText = style;
    if (tag === "img") {
      if (images >= 6) return null;
      const path = imageSource(source);
      if (!path) return null;
      images++;
      node.setAttribute("fetchpriority", "low");
      node.setAttribute("alt", "");
      node.setAttribute("src", path);
    }
    for (const child of Array.from(source.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) node.append(child.textContent ?? "");
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const element = child as Element;
      if (source === shell && !element.matches("header, main")) continue;
      if (tag === "main" && node.childElementCount === 2) break;
      const safe = copy(element, depth + 1);
      if (safe) node.append(safe);
    }
    return node;
  }
  return copy(shell, 0);
}

function loadStyle(target: Document, href: string) {
  return new Promise<void>((resolve, reject) => {
    const link = target.createElement("link");
    link.rel = "stylesheet";
    link.onload = () => resolve();
    link.onerror = () => reject(new Error("Preview style unavailable"));
    link.href = href;
    target.head.append(link);
  });
}

export function parseSnapshot(markup: string) {
  // The template contents document has no browsing context. Unlike parsing in the
  // visible page, initial parsing cannot start requests for the destination's assets.
  const inert = document.createElement("template").content.ownerDocument;
  const parsed = inert.createRange().createContextualFragment(markup);
  const shell = parsed.querySelector(".site-shell");
  if (!shell?.querySelector("main.site-main")) throw new Error("No public content");
  const styles = new Set<string>();
  for (const link of Array.from(parsed.querySelectorAll('link[rel="stylesheet"]'))) {
    const href = link.getAttribute("href") ?? "";
    if (
      /^\/(?:_next\/static|_taskedin\/styles)\/[\w./%-]+\.css(?:\?[\w=&.-]+)?$/.test(href) &&
      !href.includes("..") &&
      !/%(?:2e|2f|5c)/i.test(href)
    )
      styles.add(href);
  }
  if (!styles.size || styles.size > 32) throw new Error("Missing preview styles");
  const snapshot = createSnapshot(shell, inert);
  if (!snapshot?.querySelector("main > *")) throw new Error("Empty preview");
  snapshot.dataset.motionProfile = "off";
  return {
    snapshot,
    styles,
    title: parsed.querySelector("title")?.textContent?.trim().slice(0, 180)
  };
}

export type PreviewSnapshot = ReturnType<typeof parseSnapshot>;

export async function renderSnapshot(target: Document, { snapshot, styles }: PreviewSnapshot) {
  const root = target.documentElement;
  root.className = document.documentElement.className;
  root.dataset.publicColorScheme = document.documentElement.dataset.publicColorScheme;
  root.dataset.motionBootstrap = "disabled";
  root.lang = snapshot.lang === "ar" ? "ar" : "en";
  root.dir = root.lang === "ar" ? "rtl" : "ltr";
  const stable = target.createElement("style");
  stable.textContent =
    "html,body{overflow:hidden} *,*::before,*::after{animation:none!important;transition:none!important}";
  target.head.append(stable);
  const content = target.importNode(snapshot, true);
  for (const image of Array.from(content.querySelectorAll("img"))) {
    image.onerror = () => image.remove();
  }
  target.body.replaceChildren(content);
  await Promise.all(Array.from(styles, (href) => loadStyle(target, href)));
}
